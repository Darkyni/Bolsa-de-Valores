import { describe, expect, it } from 'vitest';
import { calculateInvestmentScore } from '../lib/analytics/investment-score';

const complete = {
  annualReturnPct: 12,
  volatilityPct: 8,
  maxDrawdownPct: -12,
  expenseRatioPct: 1,
  liquidityDays: 2,
  benchmarkExcessPct: 2,
};

describe('calculateInvestmentScore', () => {
  it('calculates a bounded score and full coverage for complete metrics', () => {
    const result = calculateInvestmentScore(complete);
    expect(result.score).not.toBeNull();
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
    expect(result.coveragePct).toBe(100);
    expect(result.dimensions).toHaveLength(6);
  });

  it('does not produce a score with fewer than three dimensions', () => {
    const result = calculateInvestmentScore({ ...complete, volatilityPct: null, maxDrawdownPct: null, expenseRatioPct: null, liquidityDays: null });
    expect(result.score).toBeNull();
    expect(result.classification).toBe('insufficient');
    expect(result.coveragePct).toBe(35);
  });

  it('reweights only the dimensions with supplied data', () => {
    const result = calculateInvestmentScore({ ...complete, liquidityDays: null });
    expect(result.score).not.toBeNull();
    expect(result.coveragePct).toBe(90);
    expect(result.dimensions.find((item) => item.key === 'liquidityDays')?.score).toBeNull();
  });

  it('rejects out-of-range metrics', () => {
    expect(() => calculateInvestmentScore({ ...complete, volatilityPct: -1 })).toThrow();
  });
});
