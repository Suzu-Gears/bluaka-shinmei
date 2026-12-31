/** 欄に打たれた 0 以上の整数を、半角の数字だけにしたもの。全角・桁区切り・空白は読み替える。空欄は ''、数字でなければ null */
export function wholeNumber(raw: string): string | null {
  const text = raw.normalize('NFKC').replace(/[,、\s]/g, '');
  return /^\d*$/.test(text) ? text : null;
}
