/** 端末間の同期のテスト。サーバーは fetch を差し替えて代わりをする */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const A = 'a'.repeat(16);
const B = 'b'.repeat(16);
/** 同期コードを再発行すると、これになる */
const C = 'c'.repeat(16);

/** 同期コードごとの文書。無い同期コードは 401 */
let rows: Map<string, { rev: number; doc: string }>;
/** 届いた要求。「GET a」「POST/rotate a」の形 */
let log: string[];
/** 返事を待たせたり、失敗させたりする */
let hold: (call: string) => Promise<void> | undefined;

/** 端末 1 台分のモジュールを読み込む (呼ぶたびに別の端末になる) */
async function device() {
  const storage = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => void storage.set(k, v),
  });
  vi.resetModules();
  const store = await import('../store/store');
  const { syncEngine } = await import('../sync/engine');
  return { store, sync: syncEngine, storage };
}

/** 記録が 1 つあり、同期コード A で同期済みの端末 */
async function synced() {
  const d = await device();
  d.store.setHardGrade('ユウカ', '星3');
  await d.sync.joinWithKey(A);
  log = [];
  return d;
}

function gate() {
  let open!: () => void;
  const wait = new Promise<void>((resolve) => (open = resolve));
  return { wait, open };
}

const deny = (status: number) => Response.json({ ok: false, error: 'x' }, { status });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  rows = new Map([
    [A, { rev: 0, doc: '' }],
    [B, { rev: 0, doc: '' }],
  ]);
  log = [];
  hold = () => undefined;
  vi.stubGlobal('navigator', { onLine: true });
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const key = (init.headers as Record<string, string>).Authorization.replace('Bearer ', '');
    const call = `${init.method}${url.replace('/api/sync', '')} ${key[0]}`;
    log.push(call);
    await hold(call);
    const row = rows.get(key);
    if (!row) return deny(401);
    if (url.endsWith('/rotate')) {
      rows.delete(key);
      rows.set(C, row);
      return Response.json({ ok: true, key: C });
    }
    if (init.method !== 'PUT') return Response.json({ ok: true, ...row });
    const { rev, doc } = JSON.parse(init.body as string) as { rev: number; doc: string };
    if (rev !== row.rev) return Response.json({ ok: false, ...row }, { status: 409 });
    rows.set(key, { rev: rev + 1, doc });
    return Response.json({ ok: true, rev: rev + 1 });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('同期', () => {
  it('2 台の記録をまとめ、変更が無ければ保存しない', async () => {
    const one = await synced();
    const two = await device();
    two.store.setEx6('シロコ', true);
    await two.sync.joinWithKey(A);
    await one.sync.syncNow();

    for (const d of [one, two]) {
      expect(d.store.getState().doc.hardGrade['ユウカ'].v).toBe('星3');
      expect(d.store.getState().doc.ex6['シロコ'].v).toBe(true);
      expect(d.sync.getSyncStatus()).toMatchObject({ phase: 'idle', key: A, error: null });
    }
    log = [];
    await one.sync.syncNow();
    await two.sync.syncNow();
    expect(log).toEqual(['GET a', 'GET a']);
  });
});

describe('通信中に同期コードを変えたとき', () => {
  it('同期をやめたら、後から届いた記録を取り込まない', async () => {
    await synced();
    const two = await device();
    const g = gate();
    hold = () => g.wait;
    const joining = two.sync.joinWithKey(A);
    two.sync.stopSync();
    g.open();
    await joining;
    expect(two.sync.getSyncStatus()).toMatchObject({ phase: 'off', key: '' });
    expect(two.store.getState().doc.hardGrade).toEqual({});
  });

  it('やめた後に古い通信が失敗しても、再試行しない', async () => {
    const d = await synced();
    const g = gate();
    hold = () => g.wait.then(() => Promise.reject(new Error('通信できない')));
    const old = d.sync.syncNow();
    d.sync.stopSync();
    g.open();
    await old;
    log = [];
    await vi.advanceTimersByTimeAsync(600_000);
    expect(log).toEqual([]);
    expect(d.sync.getSyncStatus().phase).toBe('off');
  });

  it('別の同期コードで参加したら、その同期コードで同期する', async () => {
    const d = await synced();
    const g = gate();
    hold = (call) => (call.endsWith(' a') ? g.wait : undefined);
    const old = d.sync.syncNow();
    await d.sync.joinWithKey(B);
    g.open();
    await old;
    expect(d.sync.getSyncStatus()).toMatchObject({ phase: 'idle', key: B });
    expect(rows.get(B)!.doc).toContain('ユウカ');
    // 古い同期コードでは、始めていた取得のほかに何も送らない
    expect(log.filter((c) => c.endsWith(' a'))).toEqual(['GET a']);

    // 使えない同期コードなら、使えないと分かる
    await d.sync.joinWithKey('d'.repeat(16));
    expect(d.sync.getSyncStatus().phase).toBe('unauthorized');
  });

  it('再発行の最中に古い同期コードが 401 になっても、新しい同期コードで同期が続く', async () => {
    const d = await synced();
    const g = gate();
    hold = (call) => (call === 'GET a' ? g.wait : undefined);
    d.store.setHardGrade('ユウカ', '星4');
    const old = d.sync.syncNow();
    expect(await d.sync.rotateSyncKey()).toBe(C);
    g.open();
    await old;
    await d.sync.syncNow();
    expect(d.sync.getSyncStatus()).toMatchObject({ phase: 'idle', key: C, error: null });
    expect(rows.get(C)!.doc).toContain('星4');
  });

  it('再発行の返事を待つ間は、古い同期コードで同期しない', async () => {
    const d = await synced();
    const g = gate();
    hold = (call) => (call.includes('/rotate') ? g.wait : undefined);
    const rotating = d.sync.rotateSyncKey();
    await d.sync.syncNow();
    expect(log).toEqual(['POST/rotate a']);
    g.open();
    await rotating;
    await d.sync.syncNow();
    expect(d.sync.getSyncStatus()).toMatchObject({ phase: 'idle', key: C });
  });

  it('再発行の返事を待つ間にやめたら、同期は始まらない', async () => {
    const d = await synced();
    const g = gate();
    hold = () => g.wait;
    const rotating = d.sync.rotateSyncKey();
    d.sync.stopSync();
    g.open();
    await expect(rotating).rejects.toThrow('新しい同期コードは適用されていません');
    expect(d.sync.getSyncStatus()).toMatchObject({ phase: 'off', key: '' });
  });

  it('再発行できなかったら、元の同期コードで同期を続ける', async () => {
    const d = await synced();
    hold = (call) => (call.includes('/rotate') ? Promise.reject(new Error('通信できない')) : undefined);
    await expect(d.sync.rotateSyncKey()).rejects.toThrow('接続できませんでした');
    await d.sync.syncNow();
    expect(d.sync.getSyncStatus()).toMatchObject({ phase: 'idle', key: A });
  });
});
