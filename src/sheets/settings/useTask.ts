import { useState } from 'react';
import { keepFocus } from '../../ui/focus';
import { notify } from '../../ui/notify';

/** 通信する処理を実行する。失敗したら文言をトーストに出し、onError にも渡す */
export type RunTask = (task: () => Promise<unknown>, onError?: (error: unknown) => void) => Promise<void>;

/** 同期の操作を 1 つずつ実行する。実行中 (busy) はほかの操作のボタンを止める */
export function useTask(): { busy: boolean; run: RunTask } {
  const [busy, setBusy] = useState(false);
  const run: RunTask = async (task, onError) => {
    setBusy(true);
    try {
      await task();
    } catch (e) {
      onError?.(e);
      notify(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      // 待つ間に押せなくしたボタンや、済んで消えた欄にあったフォーカスを、ウィンドウに戻す
      requestAnimationFrame(keepFocus);
    }
  };
  return { busy, run };
}
