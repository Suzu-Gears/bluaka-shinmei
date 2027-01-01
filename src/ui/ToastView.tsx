import { ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTopSheet } from './sheetStack';
import Phrases from './Phrases';

export interface ToastState {
  id: number;
  message: string;
}

interface Props {
  toast: ToastState | null;
  onDismiss: (id: number) => void;
}

/**
 * 操作の結果を帯で出す。ふだんは画面の下に浮かせ、ウィンドウが開いているあいだは、
 * いちばん上のウィンドウの見出しの下に、中身の位置を動かさずに出す (画面の下はキーボードに隠れるので)
 */
export default function ToastView({ toast, onDismiss }: Props) {
  const shown = toast !== null;
  const slot = useTopSheet()?.querySelector<HTMLElement>('.sheet-note') ?? null;
  // 出したときの位置合わせの戻し方。出す場所が変わったら、前の場所を戻してから新しい場所で合わせる
  const restore = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    restore.current?.();
    restore.current = shown && slot ? holdSheet(slot) : null;
  }, [shown, slot]);

  const spoken = useSpoken(toast, slot);
  const live = slot?.querySelector('[role="status"]');
  return (
    <>
      {/* 読み上げの領域は常に置いておき、文だけを入れ替える (領域ごと差し込むと読まれないことがある) */}
      <div className="sr-only" role="status">
        {!live && spoken}
      </div>
      {live && createPortal(spoken, live)}
      {toast && place(<Ribbon key={toast.id} toast={toast} onDismiss={onDismiss} float={!slot} />, slot)}
    </>
  );
}

const place = (node: ReactNode, slot: HTMLElement | null) => (slot ? createPortal(node, slot) : node);

/**
 * ウィンドウは、余裕があれば上へ伸びて帯の場所を空ける (window.css)。
 * 伸びきれずに中身が下がった分は、中身のスクロールで打ち消す
 */
function holdSheet(slot: HTMLElement) {
  const body = slot.nextElementSibling as HTMLElement | null;
  const first = body?.firstElementChild;
  const last = body?.lastElementChild;
  if (!body || !first || !last) return null;
  const top = () => first.getBoundingClientRect().top;
  slot.hidden = true;
  const before = top();
  slot.hidden = false;
  let y = body.scrollTop;
  const moved = top() - before;
  body.scrollTop = y + moved;
  const rest = top() - before;
  if (rest > 0.5) {
    // 中身が短くて送りきれないときは、足りない分だけ下に余白を足す
    const pad = parseFloat(getComputedStyle(body).paddingBottom);
    const empty = body.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom - pad;
    body.style.paddingBottom = `${pad + Math.max(0, empty) + rest}px`;
    body.scrollTop += rest;
  }
  const shifted = body.scrollTop - y;
  y = body.scrollTop;
  // 帯が消えると、下端の近くではブラウザが先にスクロールを詰めるので、消える前の位置を控えておく
  const track = () => {
    y = body.scrollTop;
  };
  body.addEventListener('scroll', track, { passive: true });
  return () => {
    body.removeEventListener('scroll', track);
    body.style.paddingBottom = '';
    body.scrollTop = y - shifted;
  };
}

/** 読み上げの領域に入れる文。いったん空にしてから入れ、同じ文が続いても読まれるようにする */
function useSpoken(toast: ToastState | null, slot: HTMLElement | null): string {
  const [spoken, setSpoken] = useState('');
  const done = useRef<number | null>(null);
  useEffect(() => {
    setSpoken('');
    // 読んだ後にウィンドウが閉じて場所が変わっても、もう一度は読まない
    if (!toast || done.current === toast.id) return;
    const timer = setTimeout(() => {
      done.current = toast.id;
      setSpoken(toast.message);
    }, 100);
    return () => clearTimeout(timer);
  }, [toast, slot]);
  return spoken;
}

function Ribbon({ toast, onDismiss, float }: Props & { toast: ToastState; float: boolean }) {
  // ポインターがあるあいだは消さない (読んでいる途中で消えないように)
  const [held, setHeld] = useState(false);

  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => onDismiss(toast.id), 3500);
    return () => clearTimeout(timer);
  }, [toast, held, onDismiss]);

  return (
    <div
      className={float ? 'toast toast-float' : 'toast'}
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
    >
      <span className="toast-msg">
        <Phrases text={toast.message} />
      </span>
    </div>
  );
}
