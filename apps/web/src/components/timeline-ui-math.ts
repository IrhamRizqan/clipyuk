export function pxRatioToTimeSec(ratio: number, durationSec: number): number {
  const safeDur = Math.max(0.1, durationSec);
  const clamped = Math.max(0, Math.min(1, ratio));
  return Math.round(clamped * safeDur * 100) / 100;
}

export function spanStylePercent(
  startSec: number,
  endSec: number,
  durationSec: number
): { leftPct: number; widthPct: number } {
  const safeDur = Math.max(0.1, durationSec);
  const s = Math.max(0, Math.min(safeDur, startSec));
  const e = Math.max(s + 0.05, Math.min(safeDur, endSec));
  const leftPct = Math.round((s / safeDur) * 10000) / 100;
  const widthPct = Math.round(Math.max(1, ((e - s) / safeDur) * 100) * 100) / 100;
  return {
    leftPct,
    widthPct: Math.min(100 - leftPct, widthPct),
  };
}
