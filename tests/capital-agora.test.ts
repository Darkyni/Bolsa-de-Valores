import { describe, expect, it } from 'vitest';
import { normalizeCapitalAsset } from '@/lib/market-data/capital-agora';

describe('Capital Agora normalization', () => {
  it('normalizes daily close and daily percentage variation', () => {
    expect(normalizeCapitalAsset({
      ticker: 'PETR4',
      empresa: 'PETROLEO BRASILEIRO S.A.',
      data: '2026-11-27',
      preco: 38.25,
      variacoes: { dia: 1.19 },
      indicadores: { pvp: 1.1, dy12m: 9.4 },
    })).toMatchObject({
      symbol: 'PETR4',
      name: 'PETROLEO BRASILEIRO S.A.',
      close: 38.25,
      changePercent: 1.19,
      priceToBook: 1.1,
      dividendYield: 9.4,
      asOf: '2026-11-27',
    });
  });

  it('keeps missing values null rather than converting them to zero', () => {
    expect(normalizeCapitalAsset({ ticker: 'HGLG11', empresa: 'FII HGLG' })).toMatchObject({
      symbol: 'HGLG11',
      close: null,
      changePercent: null,
      volume: null,
      priceToBook: null,
      dividendYield: null,
    });
  });

  it('rejects malformed tickers', () => {
    expect(normalizeCapitalAsset({ ticker: '<script>', preco: 10 })).toBeNull();
  });
});
