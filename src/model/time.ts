function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 時刻を 9/24 12:34 の形にする */
export function formatDateTime(ts: number): string {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
