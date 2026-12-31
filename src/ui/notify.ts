/**
 * 短い知らせ (トースト) の出し先。部品 (設定・ウィンドウ) が、ストアを知らなくても使えるようにする。
 * ストア (store/store.ts) が起動時に登録する。
 */
interface Notifier {
  show: (message: string) => void;
  clear: () => void;
}

let notifier: Notifier | null = null;

export function setNotifier(next: Notifier): void {
  notifier = next;
}

export function notify(message: string): void {
  notifier?.show(message);
}

/** 出ている知らせを片付ける */
export function clearNotice(): void {
  notifier?.clear();
}
