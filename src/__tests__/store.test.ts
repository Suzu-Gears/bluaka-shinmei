/** 記録・「元に戻す」・保存のテスト */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHOPS, shopCountKey } from '../model/records';

const DOC_KEY = 'bluaka-shinmei/records';
const [x, y] = SHOPS[0].items;
const [sx, sy] = [x.student!, y.student!];

let full: boolean;

/** ページ 1 つ分のモジュールを読み込む。storage を渡すと、同じ端末で開き直したことになる */
async function open(storage = new Map<string, string>()) {
  /** この端末の localStorage に切り替える (ストアは、そのとき見えている localStorage に書くので) */
  const use = () =>
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => storage.get(k) ?? null,
      setItem: (k: string, v: string) => {
        if (full) throw new Error('QuotaExceededError');
        storage.set(k, v);
      },
    });
  use();
  vi.resetModules();
  const store = await import('../store/store');
  const { syncEngine } = await import('../sync/engine');
  return { store, sync: syncEngine, storage, use, held: (s: string) => store.getState().doc.shopEleph[s]?.v ?? 0 };
}

beforeEach(() => {
  full = false;
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('元に戻す', () => {
  it('続けて押した所持数は 1 つにまとめ、別の操作は順に戻す', async () => {
    const { store, held } = await open();
    const undoable = () => store.undoLabel(store.getState());
    expect(undoable()).toBeNull();
    store.setShopEleph(sx, 10);
    store.setShopEleph(sx, 20);
    store.setShopEleph(sy, 10);
    store.setShopGrade(sx, '固有1');
    store.setShopGrade(sx, '固有1');
    expect(undoable()).toBe(`${sx}の★`);
    store.undo();
    expect(store.getState().doc.shopGrade[sx].v).toBeNull();
    store.undo();
    expect([held(sx), held(sy)]).toEqual([20, 0]);
    store.undo();
    expect(held(sx)).toBe(0);
    expect(undoable()).toBeNull();
    store.undo();
  });

  it('戻した「未設定」も、保存して読み直せる', async () => {
    const { store, storage } = await open();
    store.setHardGrade('ユウカ', '星3');
    store.undo();
    const again = await open(storage);
    expect(again.store.getState().doc.hardGrade['ユウカ'].v).toBeNull();
  });
});

describe('保存', () => {
  it('できなければ印を付け、できたら消す', async () => {
    const { store, storage } = await open();
    full = true;
    store.setShopEleph(sx, 10);
    expect(store.getState().saveFailed).toBe(true);
    full = false;
    store.setShopEleph(sx, 20);
    expect(store.getState().saveFailed).toBe(false);
    expect(JSON.parse(storage.get(DOC_KEY)!).shopEleph[sx].v).toBe(20);
  });

  it('ほかのタブが書いた記録を消さない', async () => {
    const storage = new Map<string, string>();
    const one = await open(storage);
    const two = await open(storage);
    one.store.setShopCount('proficiency', x.name, 2);
    two.store.setShopEleph(sy, 30);
    const saved = JSON.parse(storage.get(DOC_KEY)!);
    expect(saved.shopCount[shopCountKey('proficiency', x.name)].v).toBe(2);
    expect(saved.shopEleph[sy].v).toBe(30);
    expect(two.store.getState().doc.shopCount[shopCountKey('proficiency', x.name)].v).toBe(2);
  });
});
