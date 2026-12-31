/**
 * アプリのデータ (ユーザーごとの記録) と計算。
 * 生徒やショップの一覧は全員共通なのでリポジトリに置き (data/*.json)、ここには持たない。
 *
 * 記録はすべて「値 + 書いた時刻」のレジスタで持ち、端末をまたいだら新しいほうを取る。
 * ショップと Hard の生徒は、神名文字の増え方が違うので別々に持つ (同じ生徒でも混ぜない)。
 * ショップの生徒は 熟達証書 と 指名手配 で共通。
 */
import { stableStringify } from './stableStringify';
import ex6Data from '../data/ex6.json';
import hardData from '../data/hard.json';
import shopsData from '../data/shops.json';

// ── 一覧 (リポジトリ) ────────────────────────────────────────────────────────

export interface ShopItem {
  name: string;
  price: number;
  stock: number;
  /** 神名文字の品物なら、その生徒 */
  student?: string;
}

export type ShopId = 'proficiency' | 'wanted';

export const SHOPS: { id: ShopId; label: string; items: ShopItem[] }[] = [
  { id: 'proficiency', label: '熟達証書', items: shopsData.proficiency },
  { id: 'wanted', label: '指名手配', items: shopsData.wanted },
];

export interface HardArea {
  area: number;
  /** ステージ 1〜3 で神名文字が出る生徒 */
  students: string[];
}

export const HARD_AREAS: HardArea[] = hardData.areas;

// ── 育成の段階 ───────────────────────────────────────────────────────────────

/** 固有1 は星5 と同じ (固有武器が付いた段階) */
export const GRADES = ['未所持', '星1', '星2', '星3', '星4', '固有1', '固有2', '固有3', '固有4'] as const;
export type Grade = (typeof GRADES)[number];
/** これ以上上がらない段階 */
export const MAX_GRADE = '固有4' satisfies Grade;

/**
 * EX スキルの上限を Lv.6 に解放できる生徒 (深層相談)。固有の段階とは別に、神名文字がさらに要る。
 * 対象はゲームの更新で増えるので、data/ex6.json に名前を足す (Hard・ショップの一覧と同じ書き方で)
 */
const EX6_STUDENTS: ReadonlySet<string> = new Set(ex6Data.students);
export const canEx6 = (student: string): boolean => EX6_STUDENTS.has(student);
/** Lv.6 の解放に要る神名文字 */
export const EX6_ELEPH = 120;

/** 神名文字の所持数は 10 刻みで持つ (熟達証書の交換も、日々もらえる数も細かく追わないため) */
export const ELEPH_STEP = 10;
/** 200 (固有3 から固有4 に要る数) まで選べる */
export const ELEPH_CHOICES = Array.from({ length: 21 }, (_, k) => k * ELEPH_STEP);

export const elephLabel = (n: number): string => `${n}〜`;

// ── 記録 ─────────────────────────────────────────────────────────────────────

export interface Reg<T> {
  v: T;
  /** 書いた時刻 (同期で新しいほうを取るのに使う) */
  t: number;
}

export interface Records {
  schema: 1;
  /** ショップで交換する個数 [`${ShopId}:${品物の名前}`] */
  shopCount: Record<string, Reg<number>>;
  /** ショップの生徒の段階 [生徒]。null は未設定 (初めて選んだのを元に戻したとき) */
  shopGrade: Record<string, Reg<Grade | null>>;
  /** ショップの生徒の神名文字の所持数 (10 刻み) [生徒] */
  shopEleph: Record<string, Reg<number>>;
  /** Hard の生徒の段階 [生徒]。null は未設定 */
  hardGrade: Record<string, Reg<Grade | null>>;
  /** EX スキルの上限を Lv.6 に解放したか (対象の生徒だけ。ショップと Hard で共通) [生徒] */
  ex6: Record<string, Reg<boolean>>;
}

export const REG_KEYS = ['shopCount', 'shopGrade', 'shopEleph', 'hardGrade', 'ex6'] as const;
export type RegKey = (typeof REG_KEYS)[number];

export const shopCountKey = (shop: ShopId, item: string): string => `${shop}:${item}`;

export function emptyRecords(): Records {
  return { schema: 1, shopCount: {}, shopGrade: {}, shopEleph: {}, hardGrade: {}, ex6: {} };
}

const isGrade = (v: unknown): v is Grade | null =>
  v === null || (typeof v === 'string' && (GRADES as readonly string[]).includes(v));
const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0;
const isFlag = (v: unknown): v is boolean => typeof v === 'boolean';

function regs<T>(raw: unknown, valid: (v: unknown) => v is T): Record<string, Reg<T>> {
  const out: Record<string, Reg<T>> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, r] of Object.entries(raw as Record<string, unknown>)) {
    const reg = r as Partial<Reg<unknown>> | null;
    if (reg && valid(reg.v) && typeof reg.t === 'number') out[k] = { v: reg.v, t: reg.t };
  }
  return out;
}

/** 保存されていた・同期で受け取った文書を読む (形の合わないものは捨てる) */
export function normalizeRecords(raw: unknown): Records {
  const d = (raw ?? {}) as Record<string, unknown>;
  return {
    schema: 1,
    shopCount: regs(d.shopCount, isCount),
    shopGrade: regs(d.shopGrade, isGrade),
    shopEleph: regs(d.shopEleph, isCount),
    hardGrade: regs(d.hardGrade, isGrade),
    ex6: regs(d.ex6, isFlag),
  };
}

function mergeRegs<T>(a: Record<string, Reg<T>>, b: Record<string, Reg<T>>): Record<string, Reg<T>> {
  const out = { ...a };
  for (const [k, r] of Object.entries(b)) if (!out[k] || r.t > out[k].t) out[k] = r;
  return out;
}

/** 2 つの端末の記録をまとめる。項目ごとに新しく書いたほうを取る */
export function mergeRecords(a: Records, b: Records): Records {
  return {
    schema: 1,
    shopCount: mergeRegs(a.shopCount, b.shopCount),
    shopGrade: mergeRegs(a.shopGrade, b.shopGrade),
    shopEleph: mergeRegs(a.shopEleph, b.shopEleph),
    hardGrade: mergeRegs(a.hardGrade, b.hardGrade),
    ex6: mergeRegs(a.ex6, b.ex6),
  };
}

export const sameRecords = (a: Records, b: Records): boolean => stableStringify(a) === stableStringify(b);

export const isPristineRecords = (doc: Records): boolean => REG_KEYS.every((k) => Object.keys(doc[k]).length === 0);

// ── あと何個要るか ───────────────────────────────────────────────────────────

/**
 * その生徒を完凸 (固有4 と、対象の生徒なら EX スキル Lv.6 の解放) にするまでに要る神名文字。
 * 0 なら完凸。段階が未設定・未所持なら分からないので null
 */
export function elephLeft(doc: Records, student: string, grade: Grade | undefined): number | null {
  if (!grade || grade === '未所持') return null;
  return elephBetween(grade, MAX_GRADE) + (canEx6(student) && !doc.ex6[student]?.v ? EX6_ELEPH : 0);
}

/** 記録してある段階。未設定なら undefined */
export const shopGradeOf = (doc: Records, student: string): Grade | undefined => doc.shopGrade[student]?.v ?? undefined;
export const hardGradeOf = (doc: Records, student: string): Grade | undefined => doc.hardGrade[student]?.v ?? undefined;

const gradeAfter = (grade: Grade | undefined): Grade | null =>
  !grade || grade === '未所持' || grade === MAX_GRADE ? null : GRADES[GRADES.indexOf(grade) + 1];

/** 次の段階 (固有4 なら EX スキル Lv.6 の解放) に要る神名文字。段階が分からないか、もう上が無ければ null */
export function nextNeed(doc: Records, student: string, grade: Grade | undefined): number | null {
  if (grade === MAX_GRADE) return elephLeft(doc, student, grade) || null;
  const next = gradeAfter(grade);
  return next && elephBetween(grade as CalcStep, next as CalcStep);
}

/** 今の状態から 1 つ上げるのに要る神名文字と、上げた先。段階が分からないか、もう上が無ければ null */
export function nextStep(doc: Records, student: string, grade: Grade | undefined): { need: number; to: CalcStep } | null {
  const need = nextNeed(doc, student, grade);
  return need ? { need, to: (gradeAfter(grade) ?? 'EX6') as CalcStep } : null;
}

/** 所持数で上げられる次の段階。足りなければ null */
export function reachable(doc: Records, student: string, grade: Grade | undefined, held: number): Grade | null {
  const next = gradeAfter(grade);
  return next && held >= (nextNeed(doc, student, grade) ?? Infinity) ? next : null;
}

// ── ショップ ─────────────────────────────────────────────────────────────────

/** 神名文字の品物 1 回の交換で増える数 */
export const ELEPH_PER_BUY = 5;

const heldOf = (doc: Records, student: string): number => doc.shopEleph[student]?.v ?? 0;

/** 完凸か、完凸までの神名文字をもう持っている生徒の神名文字は、これ以上ショップで交換できない */
export function soldOut(doc: Records, item: ShopItem): boolean {
  if (!item.student) return false;
  const left = elephLeft(doc, item.student, shopGradeOf(doc, item.student));
  return left !== null && heldOf(doc, item.student) >= left;
}

/** 選んである交換の回数。交換できない品物は 0 回 */
export const chosenCount = (doc: Records, shop: ShopId, item: ShopItem): number =>
  soldOut(doc, item) ? 0 : (doc.shopCount[shopCountKey(shop, item.name)]?.v ?? 0);

/** 選んだ交換に要る通貨の合計 */
export const shopTotal = (doc: Records, shop: ShopId, items: ShopItem[]): number =>
  items.reduce((sum, item) => sum + item.price * chosenCount(doc, shop, item), 0);

// ── Hard ─────────────────────────────────────────────────────────────────────

/** Hard で神名文字が出る生徒と、出るステージの番号 */
export const HARD_STUDENTS: { student: string; areas: number[] }[] = (() => {
  const areas = new Map<string, number[]>();
  for (const a of HARD_AREAS)
    for (const s of a.students) {
      const list = areas.get(s) ?? [];
      if (!list.includes(a.area)) areas.set(s, [...list, a.area]);
    }
  return [...areas].map(([student, list]) => ({ student, areas: list }));
})();

export interface HardStudent {
  student: string;
  areas: number[];
  grade: Grade | undefined;
}

export type HardSort = 'name' | 'grade';

/** 完凸していない生徒。名前順か、星・固有の高い順に並べる (同じなら名前順。未所持・未設定は後ろ) */
export function hardTodoStudents(doc: Records, sort: HardSort): HardStudent[] {
  const rank = (s: HardStudent) => (sort === 'grade' && s.grade ? GRADES.indexOf(s.grade) : -1);
  return HARD_STUDENTS.map((s) => {
    return { ...s, grade: hardGradeOf(doc, s.student) };
  })
    .filter((s) => elephLeft(doc, s.student, s.grade) !== 0)
    .sort((a, b) => rank(b) - rank(a) || a.student.localeCompare(b.student, 'ja'));
}

// ── 神名のカケラの計算 ───────────────────────────────────────────────────────

/** 計算の表に出す段階 (未所持は除く)。EX6 は、固有4 にしたうえで EX スキル Lv.6 も解放した段階 */
export const CALC_STEPS = ['星1', '星2', '星3', '星4', '固有1', '固有2', '固有3', '固有4', 'EX6'] as const;
export type CalcStep = (typeof CALC_STEPS)[number];
/** その段階に上げるのに要る神名文字 */
const ELEPH_TO: Partial<Record<CalcStep, number>> = {
  星2: 30,
  星3: 80,
  星4: 100,
  固有1: 120,
  固有2: 120,
  固有3: 180,
  固有4: 200,
  EX6: EX6_ELEPH,
};

/** from から to まで上げるのに要る神名文字 */
export function elephBetween(from: CalcStep, to: CalcStep): number {
  const i = CALC_STEPS.indexOf(from);
  const j = CALC_STEPS.indexOf(to);
  return CALC_STEPS.slice(i + 1, j + 1).reduce((sum, g) => sum + (ELEPH_TO[g] ?? 0), 0);
}

/** 1 つの単価で買える数。使い切ると単価が 1 上がる */
export const PRICE_SPAN = 20;
/** いちばん高い単価。ここからは何個買っても変わらない */
export const PRICE_MAX = 5;
/** カケラで買った累計はここまで入れられれば足りる (81 個目からはずっと 5 カケラ) */
export const BOUGHT_MAX = PRICE_SPAN * (PRICE_MAX - 1);

/** カケラで買った累計から、今の単価と、その単価で買える残りの数。いちばん高い単価では残りの上限が無い (null) */
export function priceFromBought(bought: number): { price: number; left: number | null } {
  if (bought >= BOUGHT_MAX) return { price: PRICE_MAX, left: null };
  return { price: Math.floor(bought / PRICE_SPAN) + 1, left: PRICE_SPAN - (bought % PRICE_SPAN) };
}

/** 今の単価と、その単価で買える残りの数 (1〜20) から、カケラで買った累計 */
export function boughtFromPrice(price: number, left: number | null): number {
  if (price >= PRICE_MAX) return BOUGHT_MAX;
  return price * PRICE_SPAN - (left ?? PRICE_SPAN);
}

/**
 * 神名のカケラで神名文字を n 個買うときのカケラの数。
 * 1 個の値段は、それまでに買った累計で決まる (1〜20 個目は 1、21〜40 は 2 … 81 個目から 5)
 */
export function kakeraCost(n: number, bought: number): number {
  let sum = 0;
  for (let k = bought + 1; k <= bought + n; k++) sum += Math.min(Math.ceil(k / PRICE_SPAN), PRICE_MAX);
  return sum;
}

/** from から to まで上げるのに要る神名のカケラ (手持ちの神名文字で足りる分は買わない) */
export function kakeraNeeded(from: CalcStep, to: CalcStep, held: number, bought: number): number {
  return kakeraCost(Math.max(0, elephBetween(from, to) - held), bought);
}
