import { describe, expect, it } from "vitest";
import { normalizeHistorySeries } from "../lib/market-data/normalize-history";

describe("global market history normalization", () => {
  it("sorts chronologically and removes duplicate timestamps without merging bars", () => {
    const points = normalizeHistorySeries([
      { timestamp: 300, open: 12, high: 14, low: 11, close: 13, volume: 30 },
      { timestamp: 100, open: 9, high: 11, low: 8, close: 10, volume: 10 },
      { timestamp: 300, open: 99, high: 99, low: 99, close: 99, volume: 99 },
    ]);
    expect(points.map((point) => point.timestamp)).toEqual([100, 300]);
    expect(points[1].close).toBe(13);
  });

  it("rejects invalid OHLC, non-positive prices and invalid timestamps", () => {
    const points = normalizeHistorySeries([
      { timestamp: 1, open: 10, high: 9, low: 8, close: 10 },
      { timestamp: 2, open: 10, high: 12, low: 11, close: 10 },
      { timestamp: 3, open: 0, high: 12, low: 8, close: 10 },
      { timestamp: 0, open: 10, high: 12, low: 8, close: 10 },
    ]);
    expect(points).toHaveLength(0);
  });

  it("keeps partial observations explicitly marked and never invents missing OHLC", () => {
    const points = normalizeHistorySeries([{ timestamp: 10, close: 25, volume: -1 }]);
    expect(points).toHaveLength(1);
    expect(points[0]).toMatchObject({ open: null, high: null, low: null, close: 25, volume: null, quality: "partial" });
  });
});
