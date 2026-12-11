import { describe, expect, it } from 'vitest';
import { calculateMarketOutlookBalance, type MarketEvidence } from '../lib/quantitative/market-outlook';

const now = new Date('2026-12-11T12:00:00Z');
const evidence: MarketEvidence[] = [
  { title: 'Growth', publisher: 'Research A', sourceUrl: 'https://a.example/research', publishedAt: '2026-12-01T00:00:00Z', stance: 'bullish', claimType: 'forecast', confidencePct: 80 },
  { title: 'Risk', publisher: 'Research B', sourceUrl: 'https://b.example/risk', publishedAt: '2026-12-02T00:00:00Z', stance: 'bearish', claimType: 'fact', confidencePct: 70 },
  { title: 'Neutral', publisher: 'Research A', sourceUrl: 'https://a.example/neutral', publishedAt: '2026-12-03T00:00:00Z', stance: 'neutral', claimType: 'opinion', confidencePct: 60 },
];

describe('market outlook evidence balance', () => {
  it('balances positive, negative and neutral evidence without calling it probability', () => {
    const result = calculateMarketOutlookBalance(evidence, now);
    expect(result.status).toBe('balanced');
    expect(result.bullishPct! + result.bearishPct! + result.neutralPct!).toBe(100);
    expect(result.note).toContain('não probabilidade');
  });

  it('requires multiple recent publishers and excludes invalid or stale evidence', () => {
    const result = calculateMarketOutlookBalance([
      ...evidence.slice(0, 2),
      { ...evidence[2], sourceUrl: 'javascript:alert(1)' },
      { ...evidence[2], publishedAt: '2025-01-01T00:00:00Z' },
    ], now);
    expect(result.status).toBe('insufficient_evidence');
    expect(result.excludedCount).toBe(2);
    expect(result.bullishPct).toBeNull();
  });
});
