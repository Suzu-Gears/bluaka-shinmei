import { describe, expect, it } from 'vitest';
import ex6Data from '../data/ex6.json';
import {
  BOUGHT_MAX,
  ELEPH_PER_BUY,
  EX6_ELEPH,
  HARD_AREAS,
  HARD_STUDENTS,
  MAX_GRADE,
  SHOPS,
  boughtFromPrice,
  canEx6,
  elephBetween,
  elephLeft,
  emptyRecords,
  hardTodoStudents,
  kakeraCost,
  kakeraNeeded,
  mergeRecords,
  nextNeed,
  nextStep,
  normalizeRecords,
  priceFromBought,
  reachable,
  shopCountKey,
  shopTotal,
  soldOut,
} from '../model/records';

describe('eleph', () => {
  it('counts eleph needed between grades', () => {
    expect(elephBetween('星1', '星2')).toBe(30);
    expect(elephBetween('星1', '星4')).toBe(210);
    expect(elephBetween('星1', '固有4')).toBe(830);
    expect(elephBetween('固有2', '固有4')).toBe(380);
    expect(elephBetween('固有4', 'EX6')).toBe(120);
    expect(elephBetween('星1', 'EX6')).toBe(950);
  });

  it('prices eleph by how many were bought before (1 to 5 eligma each)', () => {
    expect(kakeraCost(20, 0)).toBe(20);
    expect(kakeraCost(1, 20)).toBe(2);
    expect(kakeraCost(100, 0)).toBe(20 + 40 + 60 + 80 + 100);
    expect(kakeraCost(10, 200)).toBe(50);
  });

  it('converts between the total bought and the shop price with how many are left at it', () => {
    expect(priceFromBought(0)).toEqual({ price: 1, left: 20 });
    expect(priceFromBought(20)).toEqual({ price: 2, left: 20 });
    // ゲームの購入画面で、単価 4・MAX で 11 個
    expect(boughtFromPrice(4, 11)).toBe(69);
    expect(priceFromBought(BOUGHT_MAX)).toEqual({ price: 5, left: null });
    expect(boughtFromPrice(5, null)).toBe(BOUGHT_MAX);
    for (let bought = 0; bought < BOUGHT_MAX; bought++) {
      const { price, left } = priceFromBought(bought);
      expect(boughtFromPrice(price, left)).toBe(bought);
      // 残りの数までは今の単価で買えて、その次から 1 上がる
      expect(kakeraCost(left!, bought)).toBe(left! * price);
      expect(kakeraCost(left! + 1, bought)).toBe(left! * price + price + 1);
    }
  });

  it('matches the spreadsheet (130 held, 80 bought)', () => {
    // シートの値: 星1→星4 は 400、星1→星5 (固有1) は 1000、固有2→固有4 は 1250
    expect(kakeraNeeded('星1', '星4', 130, 80)).toBe(400);
    expect(kakeraNeeded('星1', '固有1', 130, 80)).toBe(1000);
    expect(kakeraNeeded('固有2', '固有4', 130, 80)).toBe(1250);
    // 手持ちで足りるところは 0 (シートでは #NUM!)
    expect(kakeraNeeded('星1', '星3', 130, 80)).toBe(0);
  });

  it('adds 120 eleph for EX skill Lv.6, separately from the grade', () => {
    const doc = emptyRecords();
    // 対象の生徒は、固有4 でも Lv.6 を解放するまで完凸ではない
    expect(elephLeft(doc, 'シロコ', '固有4')).toBe(EX6_ELEPH);
    expect(elephLeft(doc, 'シロコ', '固有3')).toBe(200 + EX6_ELEPH);
    doc.ex6['シロコ'] = { v: true, t: 1 };
    expect(elephLeft(doc, 'シロコ', '固有4')).toBe(0);
    expect(elephLeft(doc, 'シロコ', '固有3')).toBe(200);
    // 対象でない生徒 (衣装違いも) は固有4 で完凸
    expect(elephLeft(doc, 'シロコ＊テラー', '固有4')).toBe(0);
    // 段階が分からなければ、要る数も分からない
    expect(elephLeft(doc, 'シロコ', undefined)).toBeNull();
    expect(elephLeft(doc, 'シロコ', '未所持')).toBeNull();
  });

  it('stops exchanges once enough eleph is held', () => {
    const item = { name: 'ハルナの神名文字x5', price: 1, stock: 2, student: 'ハルナ' };
    const other = { ...item, name: 'リオの神名文字x5', student: 'リオ' };
    const doc = emptyRecords();
    doc.shopGrade['ハルナ'] = { v: '固有4', t: 1 };
    doc.shopEleph['ハルナ'] = { v: 110, t: 1 };
    expect(soldOut(doc, item)).toBe(false);
    doc.shopEleph['ハルナ'] = { v: 120, t: 2 };
    expect(soldOut(doc, item)).toBe(true);
    doc.shopGrade['リオ'] = { v: '固有3', t: 1 };
    doc.shopEleph['リオ'] = { v: 190, t: 1 };
    expect(soldOut(doc, other)).toBe(false);
    doc.shopEleph['リオ'] = { v: 200, t: 2 };
    expect(soldOut(doc, other)).toBe(true);
  });

  it('lists EX Lv.6 students by the names used in the hard stages and shops', () => {
    const known = new Set([
      ...HARD_AREAS.flatMap((a) => a.students),
      ...SHOPS.flatMap((s) => s.items.flatMap((it) => it.student ?? [])),
    ]);
    expect(ex6Data.students.filter((s) => !known.has(s))).toEqual([]);
    expect(canEx6('シロコ')).toBe(true);
  });

  it('merges records by the newer write', () => {
    const a = emptyRecords();
    const b = emptyRecords();
    a.shopGrade['リオ'] = { v: '固有2', t: 10 };
    b.shopGrade['リオ'] = { v: '固有3', t: 20 };
    a.hardGrade['シミコ'] = { v: '固有3', t: 5 };
    b.shopEleph['リオ'] = { v: 30, t: 1 };
    a.ex6['シロコ'] = { v: true, t: 3 };
    b.ex6['シロコ'] = { v: false, t: 2 };
    const m = mergeRecords(a, b);
    expect(m.shopGrade['リオ'].v).toBe('固有3');
    expect(m.hardGrade['シミコ'].v).toBe('固有3');
    expect(m.shopEleph['リオ'].v).toBe(30);
    expect(m.ex6['シロコ'].v).toBe(true);
    expect(mergeRecords(b, a)).toEqual(m);
  });

  it('drops malformed records', () => {
    const doc = normalizeRecords({ shopGrade: { a: { v: '星9', t: 1 }, b: { v: '固有1', t: 2 } }, shopEleph: { c: { v: -10, t: 1 } } });
    expect(Object.keys(doc.shopGrade)).toEqual(['b']);
    expect(doc.shopEleph).toEqual({});
    // Lv.6 の記録が無い古い文書も読める
    expect(doc.ex6).toEqual({});
  });

  it('totals the chosen exchanges', () => {
    const shop = SHOPS[0];
    const doc = emptyRecords();
    const [x, y] = shop.items;
    doc.shopCount[shopCountKey(shop.id, x.name)] = { v: 2, t: 1 };
    doc.shopCount[shopCountKey(shop.id, y.name)] = { v: 1, t: 1 };
    expect(shopTotal(doc, shop.id, shop.items)).toBe(x.price * 2 + y.price);
    // 最大の段階の生徒の神名文字は交換できないので、合計に入れない
    expect(x.student).toBeTruthy();
    doc.shopGrade[x.student!] = { v: MAX_GRADE, t: 1 };
    expect(shopTotal(doc, shop.id, shop.items)).toBe(y.price);
  });

  it('has the hard stages and shops from the data files', () => {
    expect(HARD_AREAS.find((a) => a.area === 20)?.students).toEqual(['セリナ', 'ハレ', 'イオリ']);
    expect(SHOPS.map((s) => s.items.length).every((n) => n > 0)).toBe(true);
  });

  it('says which step comes next', () => {
    const doc = emptyRecords();
    expect(nextStep(doc, 'リオ', '星4')).toEqual({ need: 120, to: '固有1' });
    expect(nextStep(doc, 'リオ', '固有3')).toEqual({ need: 200, to: '固有4' });
    expect(nextStep(doc, 'リオ', '固有4')).toBeNull();
    expect(nextStep(doc, 'シロコ', '固有3')).toEqual({ need: 200, to: '固有4' });
    expect(nextStep(doc, 'シロコ', '固有4')).toEqual({ need: EX6_ELEPH, to: 'EX6' });
    doc.ex6['シロコ'] = { v: true, t: 1 };
    expect(nextStep(doc, 'シロコ', '固有4')).toBeNull();
    expect(nextStep(doc, 'リオ', '未所持')).toBeNull();
    expect(nextStep(doc, 'リオ', undefined)).toBeNull();
  });

  it('says what the next grade needs, and when the held eleph is enough', () => {
    const doc = emptyRecords();
    expect(nextNeed(doc, 'リオ', '固有1')).toBe(120);
    expect(nextNeed(doc, 'リオ', '固有3')).toBe(200);
    expect(nextNeed(doc, 'リオ', '固有4')).toBeNull();
    expect(nextNeed(doc, 'シロコ', '固有4')).toBe(EX6_ELEPH);
    expect(nextNeed(doc, 'リオ', '未所持')).toBeNull();
    expect(nextNeed(doc, 'リオ', undefined)).toBeNull();
    expect(reachable(doc, 'リオ', '固有1', 110)).toBeNull();
    expect(reachable(doc, 'リオ', '固有1', 120)).toBe('固有2');
    expect(reachable(doc, 'リオ', '未所持', 200)).toBeNull();
    expect(reachable(doc, 'シロコ', '固有4', 200)).toBeNull();
  });

  it('sorts hard students by name or by grade, unknown grades last', () => {
    const doc = emptyRecords();
    expect(HARD_STUDENTS.find((s) => s.student === 'ハスミ')?.areas).toEqual([3, 8, 11]);
    doc.hardGrade['アカリ'] = { v: '星4', t: 1 };
    doc.hardGrade['ハスミ'] = { v: '固有3', t: 1 };
    doc.hardGrade['セリカ'] = { v: '固有4', t: 1 };
    doc.hardGrade['スズミ'] = { v: null, t: 1 };
    doc.hardGrade['アスナ'] = { v: '未所持', t: 1 };
    const todo = hardTodoStudents(doc, 'grade');
    expect(todo.slice(0, 2).map((s) => s.student)).toEqual(['ハスミ', 'アカリ']);
    expect(todo[2].student).toBe('アスナ');
    expect(todo.slice(3).every((s) => !s.grade)).toBe(true);
    const names = hardTodoStudents(doc, 'name').map((s) => s.student);
    expect(names.slice(0, 3)).toEqual(['アイリ', 'アカリ', 'アスナ']);
    expect([...names].sort()).toEqual(todo.map((s) => s.student).sort());
    expect(todo.some((s) => s.student === 'セリカ')).toBe(false);
    expect(todo.length).toBe(HARD_STUDENTS.length - 1);
  });
});

describe('ショップの記録', () => {
  it('の神名文字の品物は、どれも 1 回で 5 個', () => {
    const names = SHOPS.flatMap((s) => s.items.filter((it) => it.student).map((it) => [it.name, it.student]));
    expect(names.filter(([name, student]) => name !== `${student}の神名文字x${ELEPH_PER_BUY}`)).toEqual([]);
  });

  it('は、前の版の「所持数に足す」の記録が残っていても読める', () => {
    const doc = { ...emptyRecords(), shopCount: { a: { v: 2, t: 1 } }, shopEleph: { b: { v: 30, t: 2 } } };
    expect(normalizeRecords({ ...doc, shopAdded: { a: { v: 2, t: 1, m: '2026-12' } } })).toEqual(doc);
  });
});
