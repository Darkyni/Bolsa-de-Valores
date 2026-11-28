import { describe, expect, it } from 'vitest';
import { calculatePerformance, calculatePeriodReturns } from '@/lib/analytics/performance';

describe('performance analytics', () => {
  it('calculates cumulative return, volatility and drawdown from a valid series', () => {
    const result = calculatePerformance([
      { date: '2025-01-01', value: 100 },
      { date: '2025-01-02', value: 110 },
      { date: '2025-01-03', value: 99 },
      { date: '2025-01-04', value: 108 },
    ]);
    expect(result?.cumulativeReturnPercent).toBeCloseTo(8);
    expect(result?.maximumDrawdownPercent).toBeCloseTo(-10);
    expect(result?.observations).toBe(4);
    expect(result?.annualizedVolatilityPercent).toBeGreaterThan(0);
  });

  it('ignores null, invalid and duplicate dates and reports exclusions', () => {
    const result = calculatePerformance([
      { date: '2025-01-01', value: 100 },
      { date: '2025-01-01', value: 120 },
      { date: '2025-01-02', value: null },
      { date: '2025-01-03', value: 110 },
      { date: '2025-01-04', value: 115 },
    ]);
    expect(result?.observations).toBe(3);
    expect(result?.warnings.some(warning => warning.includes('excluídas'))).toBe(true);
  });

  it('does not calculate metrics with insufficient history', () => {
    expect(calculatePerformance([{ date: '2025-01-01', value: 100 }, { date: '2025-01-02', value: 101 }])).toBeNull();
  });

  it('rejects invalid annualization configuration', () => {
    expect(() => calculatePerformance([], { periodsPerYear: 0 })).toThrow();
  });

  it('returns period returns in chronological order', () => {
    const result = calculatePeriodReturns([
      { date: '2025-01-01', value: 100 },
      { date: '2025-01-02', value: 105 },
      { date: '2025-01-03', value: 100 },
    ]);
    expect(result).toHaveLength(2);\n    expect(result[0].returnPercent).toBeCloseTo(5, 10);\n    expect(result[1].returnPercent).toBeCloseTo(-4.7619, 3);
  });
});
