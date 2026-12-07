import { describe, expect, it } from 'vitest';
import { calculateQuantitativeAnalysis } from '../lib/quantitative/analysis';

const series = (count: number, closeAt: (index: number) => number) => {
  const points: Array<{date:string;close:number}> = [];
  const date = new Date(Date.UTC(2025, 0, 1));
  while (points.length < count) {
    if (date.getUTCDay() !== 0 && date.getUTCDay() !== 6) {
      points.push({ date: date.toISOString().slice(0, 10), close: closeAt(points.length) });
    }
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return points;
};

const analyze = (points: Array<{date:string;close:number}>, extra: Partial<Parameters<typeof calculateQuantitativeAnalysis>[0]> = {}) =>
  calculateQuantitativeAnalysis({
    symbol: 'TEST',
    points,
    source: 'fixture',
    sourceUrl: 'https://example.com',
    methodology: 'Synthetic test fixture',
    ...extra,
  });

describe('quantitative analysis engine', () => {
  it('calculates moving averages and momentum from input observations', () => {
    const result = analyze(series(260, index => 100 + index));
    expect(result.observations).toBe(260);
    expect(result.indicators.sma['20']).toBeCloseTo(349.5, 5);
    expect(result.indicators.sma['200']).not.toBeNull();
    expect(result.indicators.rsi14).toBe(100);
    expect(result.indicators.macd).not.toBeNull();
    expect(result.scenarios.map(item => item.horizon)).toEqual(['1 mês', '3 meses', '6 meses', '1 ano']);
    expect(result.dataScore).toBeNull();
    expect(result.technicalScore).toBeGreaterThanOrEqual(0);
    expect(result.technicalScore).toBeLessThanOrEqual(100);
    expect(result.technicalScoreLabel).toBe('Muito altista');
    expect(result.technicalScoreCoverage).toBe(100);
    expect(result.historyStart).toBe('2025-01-01');
    expect(result.historyEnd).toBe(series(260, index => 100 + index).at(-1)?.date);
  });

  it('calculates a bearish technical score for a sustained declining series', () => {
    const result = analyze(series(260, index => 500 - index * 0.8));
    expect(result.technicalScore).not.toBeNull();
    expect(result.technicalScore!).toBeLessThan(50);
    expect(result.technicalScoreLabel).toMatch(/baixista/i);
    expect(result.technicalScoreReason).toContain('não é nota fundamentalista');
  });

  it('does not invent a technical score when the sample is too short', () => {
    const result = analyze(series(25, index => 50 + index));
    expect(result.technicalScore).toBeNull();
    expect(result.technicalScoreLabel).toBe('Amostra insuficiente');
  });

  it('does not manufacture long moving averages or scenarios for short histories', () => {
    const result = analyze(series(25, index => 50 + index * 0.2));
    expect(result.indicators.sma['50']).toBeNull();
    expect(result.indicators.sma['200']).toBeNull();
    expect(result.scenarios).toHaveLength(0);
    expect(result.warnings.length).toBeGreaterThan(0);
  });

  it('keeps the first valid observation for duplicate dates and rejects malformed dates', () => {
    const result = analyze([
      { date: '2025-01-01', close: 100 },
      { date: '2025-01-02', close: 101 },
      { date: '2025-01-02', close: 102 },
      { date: '2025-02-30', close: 103 },
      { date: 'not-a-date', close: 104 },
      { date: '2025-01-03', close: Number.NaN },
    ]);
    expect(result.observations).toBe(2);
    expect(result.historyEnd).toBe('2025-01-02');
    expect(result.warnings).toContain('3 observações inválidas foram descartadas.');
    expect(result.warnings).toContain('1 datas duplicadas foram ignoradas; a primeira observação válida foi preservada.');
  });

  it('requires longer samples before showing multi-year projections', () => {
    const threeYear = analyze(series(756, index => 100 * Math.exp(index * 0.0002)));
    expect(threeYear.scenarios.some(item => item.horizon === '3 anos')).toBe(true);
    expect(threeYear.scenarios.some(item => item.horizon === '5 anos')).toBe(false);

    const fiveYear = analyze(series(1000, index => 100 * Math.exp(index * 0.0002)));
    expect(fiveYear.scenarios.some(item => item.horizon === '5 anos')).toBe(true);
  });

  it('uses scale-independent log-price trend direction', () => {
    const base = analyze(series(90, index => 100 + index * 0.5));
    const scaled = analyze(series(90, index => 1000 + index * 5));
    expect(base.trend.direction).toBe('positive');
    expect(scaled.trend.direction).toBe('positive');
    expect(base.trend.rSquared).toBeCloseTo(scaled.trend.rSquared!, 8);
  });

  it('labels raw-close analysis and discloses the limitation', () => {
    const result = analyze(series(40, index => 100 + index), { priceBasis: 'close' });
    expect(result.priceBasis).toBe('close');
    expect(result.warnings.some(warning => warning.includes('fechamentos não ajustados'))).toBe(true);
  });

  it('produces deterministic empirical-bootstrap scenarios for the same input', () => {
    const points = series(100, index => 100 * Math.exp(index * 0.0001 + Math.sin(index) * 0.01));
    const first = analyze(points);
    const second = analyze(points);
    expect(first.scenarios).toEqual(second.scenarios);
    expect(first.scenarios).toHaveLength(2);
    expect(first.scenarios[0].p5).toBeLessThan(first.scenarios[0].p95);
  });
});
