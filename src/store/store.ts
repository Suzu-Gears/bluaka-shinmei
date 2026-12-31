/**
 * アプリの状態。記録 (Records) は localStorage に置き、同期は裏で追いかける (sync/engine.ts)。
 * 画面の状態 (開いているタブなど) はこの端末だけのもの。「元に戻す」の履歴は、閉じると消える。
 */
import { useSyncExternalStore } from 'react';
import { observeTick, tick } from '../model/tick';
import type { ToastState } from '../ui/ToastView';
import { setNotifier } from '../ui/notify';
import {
  HardSort,
  Records,
  Grade,
  REG_KEYS,
  RegKey,
  ShopId,
  emptyRecords,
  mergeRecords,
  normalizeRecords,
  sameRecords,
  shopCountKey,
} from '../model/records';
import { undoText } from '../text';

const DOC_KEY = 'bluaka-shinmei/records';
const LOCAL_KEY = 'bluaka-shinmei/local';
const HISTORY_LIMIT = 50;
/** 同じ項目を続けて直したとき、1 つの「元に戻す」にまとめる間隔 */
const COALESCE_MS = 4000;

export type Tab = 'shop' | 'hard' | 'calc';
export type HardView = 'student' | 'stage';
export type CalcInput = 'price' | 'total';

export interface LocalState {
  tab: Tab;
  shop: ShopId;
  /** Hard をステージごとに見るか、生徒ごとに見るか */
  hardView: HardView;
  /** Hard の生徒の並び順 */
  hardSort: HardSort;
  /** Hard のステージを、完凸していない生徒のいるものだけに絞るか */
  hardTodo: boolean;
  /** ショップを、選んだ (交換数が 1 以上の) 品物だけに絞るか */
  shopChecked: boolean;
  /** ショップで、完凸 (最大の段階) の生徒の品物を隠すか */
  shopHideMax: boolean;
  /** 計算の「カケラで買った数」を、単価と購入可能数で入れるか、累計で入れるか */
  calcInput: CalcInput;
}

interface Change {
  key: RegKey;
  id: string;
  /** 変える前の値。記録が無かったら undefined */
  before: Records[RegKey][string] | undefined;
}

interface HistoryEntry {
  label: string;
  changes: Change[];
  /** 同じ印の続いた変更は、1 つにまとめる */
  key?: string;
  at: number;
}

export interface StoreState {
  doc: Records;
  local: LocalState;
  history: HistoryEntry[];
  toast: ToastState | null;
  /** 端末に保存できていないか。操作しても消えないよう、知らせ (toast) とは別に持つ */
  saveFailed: boolean;
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** 書けたかどうかを返す。容量超過やプライベートモードで書けなくても、動作は続ける */
function safeSet(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function parse(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function loadLocal(): LocalState {
  const raw = (parse(safeGet(LOCAL_KEY)) ?? {}) as Partial<LocalState>;
  return {
    tab: raw.tab === 'hard' || raw.tab === 'calc' ? raw.tab : 'shop',
    shop: raw.shop === 'wanted' ? 'wanted' : 'proficiency',
    hardView: raw.hardView === 'student' ? 'student' : 'stage',
    hardSort: raw.hardSort === 'grade' ? 'grade' : 'name',
    hardTodo: raw.hardTodo !== false,
    shopChecked: raw.shopChecked === true,
    shopHideMax: raw.shopHideMax === true,
    calcInput: raw.calcInput === 'total' ? 'total' : 'price',
  };
}

/** 最後に読み書きした保存データ。違っていたら、ほかのタブが書いている */
let savedRaw = safeGet(DOC_KEY);

let state: StoreState = {
  doc: normalizeRecords(parse(savedRaw) ?? emptyRecords()),
  local: loadLocal(),
  history: [],
  toast: null,
  saveFailed: false,
};

/** 受け取った記録より古い時刻で書かないよう、時刻の底を上げておく */
function observe(doc: Records) {
  for (const key of REG_KEYS) for (const r of Object.values(doc[key])) observeTick(r.t);
}
observe(state.doc);

const listeners = new Set<() => void>();
const docListeners = new Set<(fromSync: boolean) => void>();

function emit() {
  for (const l of listeners) l();
}

/**
 * 記録を保存する。保存データは複数のタブで共有しているので、ほかのタブが書いていたら混ぜてから書く。
 * 中身が同じなら書かない (タブ同士の書き合いが止まらなくなるので)。
 * 書けなければ印を付け、次の変更か、画面を離れるときにもう一度試す
 */
function saveDoc(): void {
  const raw = safeGet(DOC_KEY);
  if (raw !== null && raw !== savedRaw) {
    const theirs = normalizeRecords(parse(raw));
    const merged = mergeRecords(state.doc, theirs);
    if (!sameRecords(merged, state.doc)) adopt(merged);
    if (sameRecords(merged, theirs)) {
      savedRaw = raw;
      return setSaveFailed(false);
    }
  }
  const text = JSON.stringify(state.doc);
  const ok = text === raw || safeSet(DOC_KEY, text);
  if (ok) savedRaw = text;
  setSaveFailed(!ok);
}

function setSaveFailed(saveFailed: boolean) {
  if (state.saveFailed !== saveFailed) state = { ...state, saveFailed };
}

/** 手元の変更以外で記録を差し替える。ほかの変更が混ざったので、「元に戻す」の履歴は消す */
function adopt(doc: Records) {
  observe(doc);
  state = { ...state, doc, history: [] };
}

if (typeof window !== 'undefined') {
  const retry = () => {
    if (!state.saveFailed) return;
    saveDoc();
    emit();
  };
  window.addEventListener('pagehide', retry);
  document.addEventListener('visibilitychange', retry);
  // ほかのタブが書いたら、表示も追いつかせる
  window.addEventListener('storage', (e) => {
    if (e.key !== DOC_KEY) return;
    saveDoc();
    emit();
  });
}

function setState(next: StoreState, docChanged: boolean, fromSync = false) {
  state = next;
  if (docChanged) saveDoc();
  emit();
  if (docChanged) for (const l of docListeners) l(fromSync);
}

export function getState(): StoreState {
  return state;
}

export function useStore<T>(selector: (s: StoreState) => T): T {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => selector(state),
  );
}

export function onRecordsChange(listener: (fromSync: boolean) => void): void {
  docListeners.add(listener);
}

/** 同期で受け取った文書に差し替える */
export function replaceFromSync(doc: Records): void {
  adopt(doc);
  setState(state, true, true);
}

// ── 変更と「元に戻す」 ───────────────────────────────────────────────────────

type Values = { [K in RegKey]?: Record<string, Records[K][string]['v']> };

interface EditOptions {
  /** 続けて直したら 1 つの「元に戻す」にまとめる印 */
  key?: string;
}

/** 記録を書き換え、「元に戻す」の履歴に積む。変わるものが無ければ何もしない */
function edit(label: string, values: Values, { key }: EditOptions = {}): void {
  const doc: Records = { ...state.doc };
  const changes: Change[] = [];
  const t = tick();
  for (const k of REG_KEYS) {
    const regs: Record<string, unknown> = { ...doc[k] };
    for (const [id, v] of Object.entries(values[k] ?? {})) {
      const before = doc[k][id];
      if (before?.v === v) continue;
      changes.push({ key: k, id, before });
      regs[id] = { v, t };
    }
    Object.assign(doc, { [k]: regs });
  }
  if (changes.length === 0) return;

  const at = Date.now();
  const top = state.history[state.history.length - 1];
  const history =
    key && top?.key === key && at - top.at < COALESCE_MS
      ? [...state.history.slice(0, -1), { ...top, at }]
      : [...state.history, { label, changes, key, at }].slice(-HISTORY_LIMIT);
  setState({ ...state, doc, history }, true);
}

/** 記録が無かったころの値。消すと同期で戻ってくるので、値として書く */
const BLANK = { shopCount: 0, shopEleph: 0, shopGrade: null, hardGrade: null, ex6: false } as const;

/** 直前の変更を取り消す */
export function undo(): void {
  const entry = state.history[state.history.length - 1];
  if (!entry) return;
  const doc: Records = { ...state.doc };
  const t = tick();
  for (const { key, id, before } of entry.changes) {
    const reg = { v: before ? before.v : BLANK[key], t };
    Object.assign(doc, { [key]: { ...doc[key], [id]: reg } });
  }
  const toast = { id: Date.now(), message: undoText.done(entry.label), undo: false };
  setState({ ...state, doc, history: state.history.slice(0, -1), toast }, true);
}

/** 「元に戻す」で取り消す操作の名前。無ければ null */
export const undoLabel = (s: StoreState): string | null => s.history[s.history.length - 1]?.label ?? null;

export function setShopCount(shop: ShopId, item: string, count: number): void {
  const id = shopCountKey(shop, item);
  edit(`${item}の交換数`, { shopCount: { [id]: count } }, { key: `count:${id}` });
}

export const setShopEleph = (student: string, count: number) =>
  edit(`${student}の所持数`, { shopEleph: { [student]: count } }, { key: `held:${student}` });
export const setShopGrade = (student: string, grade: Grade) =>
  edit(`${student}の★`, { shopGrade: { [student]: grade } });
export const setHardGrade = (student: string, grade: Grade) =>
  edit(`${student}の★`, { hardGrade: { [student]: grade } });
export const setEx6 = (student: string, done: boolean) => edit(`${student}のEX6`, { ex6: { [student]: done } });

// ── 画面の状態 ───────────────────────────────────────────────────────────────

export function setLocal(patch: Partial<LocalState>): void {
  // タブを移ったら、前の画面の操作の結果は片付ける (「元に戻す」は上のボタンでも使える)
  const moved = patch.tab !== undefined && patch.tab !== state.local.tab;
  state = { ...state, local: { ...state.local, ...patch }, toast: moved ? null : state.toast };
  safeSet(LOCAL_KEY, JSON.stringify(state.local));
  emit();
}

export function showToast(message: string): void {
  setState({ ...state, toast: { id: Date.now(), message, undo: false } }, false);
}

export function dismissToast(id: number): void {
  if (state.toast?.id === id) setState({ ...state, toast: null }, false);
}

setNotifier({
  show: showToast,
  clear: () => {
    if (state.toast) setState({ ...state, toast: null }, false);
  },
});
