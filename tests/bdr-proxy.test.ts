import { describe, expect, it } from 'vitest';
import { parseB3CashAmount, parseB3EventDate, toIndicativeBdrSeries } from '../lib/market-data/bdr-proxy';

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

describe('B3 dividend data normalization', () => {
  it('parses Brazilian decimal and thousands separators without changing the amount', () => {
    expect(parseB3CashAmount('R$ 0,1298')).toBeCloseTo(0.1298, 6);
    expect(parseB3CashAmount('R$ 1.234,56')).toBeCloseTo(1234.56, 2);
    expect(parseB3CashAmount('0.1298')).toBeCloseTo(0.1298, 6);
  });

  it('normalizes ISO and Brazilian event/payment dates', () => {
    expect(parseB3EventDate('29/12/2026')).toBe('2026-12-29');
    expect(parseB3EventDate('13/01/2027')).toBe('2027-01-13');
    expect(parseB3EventDate('2026-12-29T00:00:00')).toBe('2026-12-29');
    expect(parseB3EventDate('not-a-date')).toBeNull();
  });
});
