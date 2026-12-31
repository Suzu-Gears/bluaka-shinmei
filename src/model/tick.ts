let lastTick = 0;

/**
 * 同期の新旧比較に使う時刻 (ms)。同じミリ秒に 2 回呼ばれても必ず増えるようにする。
 * 別の端末から受け取った時刻より小さくならないよう observeTick() で底上げできる。
 */
export function tick(): number {
  lastTick = Math.max(Date.now(), lastTick + 1);
  return lastTick;
}

export function observeTick(t: number): void {
  if (Number.isFinite(t) && t > lastTick) lastTick = t;
}
