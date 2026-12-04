import { describe, expect, it } from 'vitest';
import { calculateSnapshotPerformance } from '../lib/investor/performance';

const snap = (date: string, value: number) => ({ id: date, reference_date: date, market_value: value, currency: 'BRL' });
const flow = (type: string, amount: number, date: string) => ({ transaction_type: type, gross_amount: amount, happened_at: date, fx_to_base: 1 });

describe('snapshot performance', () => {
  it('separates contributions from investment profit using modified Dietz', () => {
    const result = calculateSnapshotPerformance(
      [snap('2026-01-01', 1000), snap('2026-01-11', 1600)],
      [flow('contribution', 500, '2026-01-06T12:00:00Z')],
      'BRL',
    );
    expect(result.periods[0].netExternalFlow).toBe(500);
    expect(result.periods[0].profitLoss).toBe(100);
    expect(result.periods[0].returnPercent).toBeCloseTo(8, 8);
    expect(result.cumulativeReturnPercent).toBeCloseTo(8, 8);
  });

  it('treats withdrawals as negative external flows', () => {
    const result = calculateSnapshotPerformance(
      [snap('2026-01-01', 1000), snap('2026-01-11', 900)],
      [flow('withdrawal', 200, '2026-01-06T12:00:00Z')],
      'BRL',
    );
    expect(result.periods[0].profitLoss).toBe(100);
    expect(result.periods[0].returnPercent).toBeCloseTo(100 / 900 * 100, 8);
  });

  it('ignores buys, sells and income as external cash flows', () => {
    const result = calculateSnapshotPerformance(
      [snap('2026-01-01', 1000), snap('2026-01-11', 1100)],
      [flow('buy', 500, '2026-01-04T00:00:00Z'), flow('dividend', 20, '2026-01-05T00:00:00Z')],
      'BRL',
    );
    expect(result.periods[0].netExternalFlow).toBe(0);
    expect(result.periods[0].profitLoss).toBe(100);
  });

  it('does not calculate return without a valid positive denominator', () => {
    const result = calculateSnapshotPerformance(
      [snap('2026-01-01', 0), snap('2026-01-11', 100)],
      [], 'BRL',
    );
    expect(result.periods[0].returnPercent).toBeNull();
    expect(result.cumulativeReturnPercent).toBeNull();
  });

  it('excludes both sides of reversed external cash-flow operations', () => {
    const result = calculateSnapshotPerformance(
      [snap('2026-01-01', 1000), snap('2026-01-11', 1000)],
      [
        { ...flow('contribution', 500, '2026-01-04T00:00:00Z'), id: 'original' },
        { ...flow('contribution', 500, '2026-01-04T00:00:00Z'), id: 'reversal', reversal_of: 'original' },
      ],
      'BRL',
    );
    expect(result.periods[0].netExternalFlow).toBe(0);
    expect(result.periods[0].flowCount).toBe(0);
  });

  it('uses Recife calendar dates for timestamped cash flows', () => {
    const result = calculateSnapshotPerformance(
      [snap('2026-01-01', 1000), snap('2026-01-02', 1200)],
      [flow('contribution', 100, '2026-01-02T02:00:00Z'), flow('contribution', 100, '2026-01-02T03:00:00Z')],
      'BRL',
    );
    expect(result.periods[0].netExternalFlow).toBe(100);
    expect(result.periods[0].flowCount).toBe(1);
  });

  it('does not combine snapshots in different currencies', () => {
    const result = calculateSnapshotPerformance(
      [snap('2026-01-01', 1000), { ...snap('2026-01-11', 1200), currency: 'USD' }],
      [], 'BRL',
    );
    expect(result.periods[0].returnPercent).toBeNull();
    expect(result.cumulativeReturnPercent).toBeNull();
  });
});
