import { describe, expect, it } from 'vitest';
import {
  MarketDataResultSchema,
  MarketObservationSchema,
  validateMarketDataResult,
} from '@/lib/market-data/contract';

const validQuote = {
  kind: 'quote' as const,
  symbol: 'PETR4',
  name: 'Petrobras PN',
  assetClass: 'equity' as const,
  currency: 'BRL',
  price: 38.25,
  changeAbsolute: 0.45,
  changePercent: 1.19,
  status: 'delayed' as const,
  asOf: '2026-11-27T17:00:00-03:00',
  retrievedAt: '2026-11-27T17:15:00-03:00',
  timezone: 'America/Sao_Paulo',
  source: {
    id: 'test-provider',
    name: 'Provider de teste',
    url: 'https://example.com/market-data',
    license: 'pending_review' as const,
  },
  quality: 'partial' as const,
  delayedMinutes: 15,
  notes: [],
};

describe('market data contract', () => {
  it('accepts a quote with source, timestamp, delay and license metadata', () => {
    expect(MarketObservationSchema.safeParse(validQuote).success).toBe(true);
  });

  it('rejects a quote without an explicit currency code', () => {
    expect(MarketObservationSchema.safeParse({ ...validQuote, currency: 'R$' }).success).toBe(false);
  });

  it('rejects a delayed quote when the delay is unknown', () => {
    const { delayedMinutes: _ignored, ...quote } = validQuote;
    expect(MarketObservationSchema.safeParse(quote).success).toBe(false);
  });

  it('rejects observations dated after retrieval', () => {
    expect(MarketObservationSchema.safeParse({
      ...validQuote,
      asOf: '2026-11-27T18:00:00-03:00',
    }).success).toBe(false);
  });

  it('represents unavailable data explicitly instead of inventing a price', () => {
    const unavailable = {
      kind: 'unavailable',
      symbol: 'IBOV',
      assetClass: 'index',
      reason: 'provider_not_configured',
      checkedAt: '2026-11-27T17:15:00-03:00',
      message: 'Nenhuma fonte aprovada está configurada.',
    };
    expect(MarketDataResultSchema.safeParse(unavailable).success).toBe(true);
    expect(() => validateMarketDataResult({ ...unavailable, price: 100000 })).not.toThrow();
  });
});
