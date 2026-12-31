/** 3 桁区切り */
export function fmt(n: number): string {
  return Math.round(n).toLocaleString('ja-JP');
}
