import { describe, expect, it } from 'vitest';
import { toIndicativeBdrSeries } from '../lib/market-data/bdr-proxy';

describe('indicative BDR proxy series', () => {
  it('converts underlying ETF prices using the program parity without inventing observations', () => {
    expect(toIndicativeBdrSeries([
      { date: '2026-01-02', close: 60 },
      { date: '2026-01-05', close: 63 },
    ], 3)).toEqual([
      { date: '2026-01-02', close: 20 },
      { date: '2026-01-05', close: 21 },
    ]);
  });

  it('rejects invalid parity and filters invalid source points', () => {
    expect(() => toIndicativeBdrSeries([], 0)).toThrow('paridade');
    expect(toIndicativeBdrSeries([
      { date: '2026-01-02', close: 60 },
      { date: 'invalid', close: 63 },
      { date: '2026-01-06', close: Number.NaN },
    ], 3)).toEqual([{ date: '2026-01-02', close: 20 }]);
  });
});
