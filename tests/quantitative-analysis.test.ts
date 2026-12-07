import { describe, expect, it } from 'vitest';
import { calculateQuantitativeAnalysis } from '../lib/quantitative/analysis';

const series = (count: number, closeAt: (index: number) => number) =>
  Array.from({ length: count }, (_, index) => ({
    date: new Date(Date.UTC(2025, 0, 1 + index)).toISOString().slice(0, 10),
    close: closeAt(index),
  }));

describe('quantitative analysis engine', () => {
  it('calculates moving averages and momentum from input observations', () => {
    const result = calculateQuantitativeAnalysis({
      symbol: 'TEST', points: series(260, index => 100 + index),
      source: 'fixture', sourceUrl: 'https://example.com', methodology: 'Synthetic test fixture',
    });
    expect(result.observations).toBe(260);
    expect(result.indicators.sma['20']).toBeCloseTo(349.5, 5);
    expect(result.indicators.sma['200']).not.toBeNull();
    expect(result.indicators.rsi14).toBe(100);
    expect(result.indicators.macd).not.toBeNull();
    expect(result.scenarios).toHaveLength(4);
    expect(result.dataScore).not.toBeNull();
    expect(result.dataScoreReason).toContain('Pontuação técnica provisória');
  });

  it('does not manufacture long moving averages or Monte Carlo output for short histories', () => {
    const result = calculateQuantitativeAnalysis({
      symbol: 'SHORT', points: series(25, index => 50 + index * 0.2),
      source: 'fixture', sourceUrl: 'https://example.com', methodology: 'Synthetic test fixture',
    });
    expect(result.indicators.sma['50']).toBeNull();
    expect(result.indicators.sma['200']).toBeNull();
    expect(result.scenarios).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('removes duplicate dates and ignores invalid prices', () => {
    const result = calculateQuantitativeAnalysis({
      symbol: 'CLEAN', points: [
        { date: '2025-01-01', close: 100 },
        { date: '2025-01-02', close: 101 },
        { date: '2025-01-02', close: 102 },
        { date: '2025-01-03', close: Number.NaN },
      ],
      source: 'fixture', sourceUrl: 'https://example.com', methodology: 'Synthetic test fixture',
    });
    expect(result.observations).toBe(2);
  });
});
