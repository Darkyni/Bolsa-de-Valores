import { describe, expect, it } from 'vitest';
import { normalizeYahooChart } from '@/lib/market-data/yahoo-chart';

describe('Yahoo chart fallback normalization', () => {
  it('normalizes BRL prices, variation and daily points', () => {
    const normalized = normalizeYahooChart({
      chart: { result: [{
        meta: { symbol: 'MXRF11.SA', longName: 'Maxi Renda FII', currency: 'BRL', regularMarketPrice: 10.25, chartPreviousClose: 10, regularMarketTime: 1795800000 },
        timestamp: [1795713600, 1795800000],
        indicators: { quote: [{ close: [10, 10.25], volume: [1000, 1200] }] },
      }] },
    }, 'MXRF11.SA');
    expect(normalized?.symbol).toBe('MXRF11');
    expect(normalized?.price).toBe(10.25);
    expect(normalized?.changePercent).toBeCloseTo(2.5);
    expect(normalized?.currency).toBe('BRL');
    expect(normalized?.points).toHaveLength(2);
  });

  it('does not manufacture a price when Yahoo has no valid observations', () => {
    expect(normalizeYahooChart({ chart: { result: [{ meta: { symbol: 'MXRF11.SA', currency: 'BRL' }, timestamp: [], indicators: { quote: [{ close: [] }] } }] } }, 'MXRF11.SA')).toBeNull();
  });
});
