/**
 * 日本語の変換中のキーか。変換を確定する Enter や、候補を選ぶ矢印を、欄の操作として扱わないために使う。
 * Safari は確定の Enter で isComposing が false のまま、キー番号 229 で届く
 */
export const isImeKey = (e: { isComposing: boolean; keyCode: number }): boolean => e.isComposing || e.keyCode === 229;
