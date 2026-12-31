/**
 * 生徒とショップの一覧 (全員共通) を作り直す。ゲームの更新で一覧が変わったら手で動かし、
 * 差分を見てからコミットする: npm run data
 *
 * - src/data/hard.json:  Hard の各エリアの 3 ステージと、そこで神名文字が出る生徒 (SchaleDB)
 * - src/data/shops.json: 熟達証書と指名手配のショップの品物・単価・在庫 (攻略 wiki の表)
 *
 * EX スキル Lv.6 の対象の生徒 (src/data/ex6.json) はここでは作らない。増えたら手で名前を足す。
 *
 * wiki の書き方が変わって読めないときは、JSON を手で直してもよい。
 */
import { writeFileSync } from 'node:fs';

const OUT = new URL('../src/data/', import.meta.url);
const SCHALE = 'https://schaledb.com/data/jp';
const WIKI_SHOP = 'https://bluearchive.wikiru.jp/?%E3%82%B7%E3%83%A7%E3%83%83%E3%83%97';

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res.json();
}

// ── Hard (SchaleDB) ──────────────────────────────────────────────────────────

async function hard() {
  const stages = Object.values(await getJson(`${SCHALE}/stages.min.json`));
  const students = await getJson(`${SCHALE}/students.min.json`);
  // 生徒の神名文字のアイテム ID は生徒の ID と同じ
  const nameOf = new Map(Object.values(students).map((s) => [s.Id, s.Name]));
  const areas = new Map();
  for (const s of stages) {
    if (s.Category !== 'Campaign' || s.Difficulty !== 1) continue;
    // 初回クリア報酬ではなく、周回で出る神名文字
    const drop = s.Rewards.find((r) => r.Type === 'Item' && !r.RewardType && nameOf.has(r.Id));
    if (!drop) continue;
    const area = areas.get(s.Area) ?? [];
    area[s.Stage - 1] = nameOf.get(drop.Id);
    areas.set(s.Area, area);
  }
  return [...areas]
    .sort(([a], [b]) => a - b)
    .map(([area, students]) => ({ area, students }));
}

// ── ショップ (攻略 wiki) ─────────────────────────────────────────────────────

const text = (html) =>
  html
    .replace(/<br\s*\/?>/g, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** HTML の表を、行・列をまたぐセルを展開した 2 次元の配列にする */
function grid(table) {
  const out = [];
  const pending = [];
  for (const row of table.match(/<tr[\s\S]*?<\/tr>/g) ?? []) {
    const line = [];
    let c = 0;
    const fill = () => {
      while (pending[c]?.left > 0) {
        line[c] = pending[c].text;
        pending[c].left--;
        c++;
      }
    };
    for (const cell of row.matchAll(/<t([hd])([^>]*)>([\s\S]*?)<\/t\1>/g)) {
      fill();
      const rowspan = Number(/rowspan="(\d+)"/.exec(cell[2])?.[1] ?? 1);
      const colspan = Number(/colspan="(\d+)"/.exec(cell[2])?.[1] ?? 1);
      const t = text(cell[3]);
      for (let k = 0; k < colspan; k++) {
        line[c] = t;
        if (rowspan > 1) pending[c] = { text: t, left: rowspan - 1 };
        c++;
      }
    }
    fill();
    out.push(line);
  }
  return out;
}

const num = (s) => Number(String(s ?? '').replace(/[,，]/g, '').match(/\d+/)?.[0] ?? NaN);

/** 見出し (id) から次の見出しまでにある「アイテム名・在庫・単価」の表を読む */
function shopItems(html, id, nextId) {
  const from = html.indexOf(`id="${id}"`);
  const to = html.indexOf(`id="${nextId}"`, from);
  if (from < 0 || to < 0) throw new Error(`wiki: 見出し ${id} が見つかりません`);
  const tables = (html.slice(from, to).match(/<table[\s\S]*?<\/table>/g) ?? []).map(grid);
  const table = tables.find((g) => g[0]?.[0] === 'アイテム名' && g[0].includes('在庫') && g[0].includes('単価'));
  if (!table) throw new Error(`wiki: ${id} の品物の表が見つかりません`);
  const [head, ...rows] = table;
  const col = (name) => head.indexOf(name);
  return rows
    .map((r) => {
      const name = r[col('アイテム名')];
      const student = /^(.+)の神名文字x\d+$/.exec(name ?? '')?.[1];
      return {
        name,
        price: num(r[col('単価')]),
        stock: num(r[col('在庫')]),
        ...(student ? { student } : {}),
      };
    })
    .filter((it) => it.name && Number.isFinite(it.price) && Number.isFinite(it.stock));
}

async function shops() {
  const res = await fetch(WIKI_SHOP, { headers: { 'user-agent': 'bluaka-shinmei (data update)' } });
  if (!res.ok) throw new Error(`wiki: ${res.status}`);
  const html = await res.text();
  // 見出しの id は「ショップ」のページの並び (指名手配 → 熟達証書 → リサイクル)
  const headings = [...html.matchAll(/<h3[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/h3>/g)].map((m) => ({
    id: m[1],
    title: text(m[2]).replace(/†/g, '').trim(),
  }));
  const at = (title) => {
    const i = headings.findIndex((h) => h.title.startsWith(title));
    if (i < 0 || !headings[i + 1]) throw new Error(`wiki: 「${title}」の見出しが見つかりません`);
    return [headings[i].id, headings[i + 1].id];
  };
  return {
    proficiency: shopItems(html, ...at('熟達証書')),
    wanted: shopItems(html, ...at('指名手配')),
  };
}

const [hardAreas, shopLists] = await Promise.all([hard(), shops()]);
writeFileSync(new URL('hard.json', OUT), `${JSON.stringify({ areas: hardAreas }, null, 2)}\n`);
writeFileSync(new URL('shops.json', OUT), `${JSON.stringify(shopLists, null, 2)}\n`);
console.log(
  `Hard ${hardAreas.length} エリア / 熟達証書 ${shopLists.proficiency.length} 品 / 指名手配 ${shopLists.wanted.length} 品`,
);
