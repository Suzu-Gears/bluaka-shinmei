import { topSheet } from './sheetStack';

/**
 * フォーカスを to に移す。to が無い・消えた・押せないときは、いちばん上のウィンドウ、それも無ければ画面の中身へ。
 * 行き先を決めないと body に落ち、キーボードと読み上げが画面の先頭からやり直しになる
 */
export function focusOr(to?: Element | null): void {
  if (to instanceof HTMLElement && to.isConnected) to.focus({ preventScroll: true });
  keepFocus();
}

/** 押したものが消えてフォーカスが body に落ちていたら、いちばん上のウィンドウか画面の中身へ移す */
export function keepFocus(): void {
  if (document.activeElement && document.activeElement !== document.body) return;
  (topSheet() ?? document.querySelector('main'))?.focus({ preventScroll: true });
}
