import { describe, expect, it } from 'vitest';
import { calculateCryptoFundamentalScore } from '../lib/quantitative/crypto-score';

describe('crypto fundamental score', () => {
  it('scores only when independent network, tokenomics and risk data cover enough factors', () => {
    const result = calculateCryptoFundamentalScore({
      source: 'fixture', sourceUrl: 'https://example.com/data', asOf: '2026-12-01',
      metrics: {
        marketCapUsd: 100_000_000_000, volume24hUsd: 8_000_000_000,
        fullyDilutedValuationUsd: 120_000_000_000, circulatingSupplyPct: 85,
        activeAddressGrowth30dPct: 12, transactionGrowth30dPct: 8,
        developerActivityScore: 80, volatility30dPct: 45,
      },
    });
    expect(result.score).not.toBeNull();
    expect(result.coveragePct).toBe(90);
    expect(result.sourceUrl).toBe('https://example.com/data');
  });

  it('refuses scores when market cap denominator or coverage is missing', () => {
    const result = calculateCryptoFundamentalScore({ metrics: {
      volume24hUsd: 10_000, circulatingSupplyPct: 50,
      activeAddressGrowth30dPct: 10, developerActivityScore: 70,
    }});
    expect(result.score).toBeNull();
    expect(result.label).toBe('Cobertura insuficiente');
  });

  it('rejects impossible metric values and does not accept NaN', () => {
    const result = calculateCryptoFundamentalScore({ metrics: {
      marketCapUsd: 1000, volume24hUsd: Number.NaN,
      fullyDilutedValuationUsd: -1, circulatingSupplyPct: 150,
      activeAddressGrowth30dPct: 10, transactionGrowth30dPct: 5,
      developerActivityScore: 120, volatility30dPct: 20,
    }});
    expect(result.score).toBeNull();
  });
});
