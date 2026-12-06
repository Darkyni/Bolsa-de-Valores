export type RawHistoryPoint = {
  timestamp: number;
  open?: number | null;
  high?: number | null;
  low?: number | null;
  close?: number | null;
  adjustedClose?: number | null;
  volume?: number | null;
};

export type NormalizedHistoryPoint = {
  time: string;
  timestamp: number;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  adjustedClose: number | null;
  volume: number | null;
  quality: "complete" | "partial";
};

const finitePositive = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;

/**
 * Canonicalizes one provider series only. It never merges different providers,
 * fills market gaps, or synthesizes OHLC values.
 */
export function normalizeHistorySeries(input: RawHistoryPoint[]): NormalizedHistoryPoint[] {
  const byTimestamp = new Map<number, NormalizedHistoryPoint>();
  for (const raw of input) {
    if (!Number.isSafeInteger(raw.timestamp) || raw.timestamp <= 0) continue;
    const close = finitePositive(raw.close);
    if (close === null) continue;
    const optionalPrice = (value: number | null | undefined) =>
      value == null ? null : finitePositive(value);
    const open = optionalPrice(raw.open);
    const high = optionalPrice(raw.high);
    const low = optionalPrice(raw.low);
    const adjustedClose = optionalPrice(raw.adjustedClose);
    const hasInvalidOptionalPrice = [raw.open, raw.high, raw.low, raw.adjustedClose]
      .some((value) => value != null && finitePositive(value) === null);
    const hasInvalidVolume = raw.volume != null && (!Number.isFinite(raw.volume) || raw.volume < 0);
    if (hasInvalidOptionalPrice || hasInvalidVolume) continue;
    const volume = raw.volume ?? null;
    if (high !== null && (high < close || (open !== null && high < open) || (low !== null && high < low))) continue;
    if (low !== null && (low > close || (open !== null && low > open))) continue;
    const point: NormalizedHistoryPoint = {
      timestamp: raw.timestamp,
      time: new Date(raw.timestamp * 1000).toISOString(),
      open, high, low, close, adjustedClose, volume,
      quality: open !== null && high !== null && low !== null ? "complete" : "partial",
    };
    // Stable provider ordering: the first valid observation wins a repeated timestamp.
    if (!byTimestamp.has(raw.timestamp)) byTimestamp.set(raw.timestamp, point);
  }
  return [...byTimestamp.values()].sort((a, b) => a.timestamp - b.timestamp);
}
