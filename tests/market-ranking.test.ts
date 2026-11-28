import { describe, expect, it } from 'vitest';
import { rankComparableCandidates, type RankingCandidate } from '@/lib/analytics/market-ranking';

const candidates: RankingCandidate[] = [
  { id: 'A', name: 'Ativo A', assetClass: 'equity', currency: 'BRL', benchmark: 'IBOV', sourceLicenseApproved: true, dataAsOf: '2026-11-27T17:00:00-03:00', retrievedAt: '2026-11-27T17:10:00-03:00', observations: 252, coveragePercent: 98, metrics: { return: 15, volatility: 20 } },
  { id: 'B', name: 'Ativo B', assetClass: 'equity', currency: 'BRL', benchmark: 'IBOV', sourceLicenseApproved: true, dataAsOf: '2026-11-27T17:00:00-03:00', retrievedAt: '2026-11-27T17:10:00-03:00', observations: 252, coveragePercent: 95, metrics: { return: 12, volatility: 10 } },
  { id: 'C', name: 'Ativo C', assetClass: 'crypto', currency: 'USD', benchmark: null, sourceLicenseApproved: false, dataAsOf: '2026-11-27T17:00:00-03:00', retrievedAt: '2026-11-27T17:10:00-03:00', observations: 252, coveragePercent: 99, metrics: { return: 50, volatility: 60 } },
];

describe('transparent market ranking', () => {
  const now = new Date('2026-11-28T12:00:00-03:00');
  const options = { now, minimumObservations: 30, minimumCoveragePercent: 80, maximumAgeDays: 7, rules: [
    { metric: 'return' as const, weight: 0.6, direction: 'higher' as const },
    { metric: 'volatility' as const, weight: 0.4, direction: 'lower' as const },
  ] };

  it('ranks only comparable eligible assets and excludes unapproved sources', () => {
    const result = rankComparableCandidates(candidates, options);
    expect(result.results.map(item => item.id)).toEqual(['A', 'B']);
    expect(result.excluded[0].id).toBe('C');
    expect(result.excluded[0].reasons[0]).toContain('Licença');
  });

  it('explains scoring and never creates a ranking for a singleton group', () => {
    const result = rankComparableCandidates([candidates[0]], options);
    expect(result.results).toHaveLength(0);
    expect(result.excluded[0].reasons[0]).toContain('menos de dois');
    expect(result.methodology.length).toBeGreaterThan(2);
  });

  it('rejects non-positive weights', () => {
    expect(() => rankComparableCandidates(candidates, { ...options, rules: [{ metric: 'return', weight: 0, direction: 'higher' }] })).toThrow();
  });
});
