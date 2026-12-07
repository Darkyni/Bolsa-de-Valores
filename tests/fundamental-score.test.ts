import { describe, expect, it } from 'vitest';
import { calculateFundamentalScore } from '../lib/quantitative/fundamental-score';

describe('class-specific fundamental score', () => {
  it('scores a company only from available financial and valuation factors', () => {
    const result = calculateFundamentalScore({
      assetClass: 'equity',
      source: 'CVM DFP/ITR',
      asOf: '2026-09-30',
      metrics: {
        revenueGrowthPct: 12, operatingMarginPct: 18, netMarginPct: 10,
        returnOnEquityPct: 16, debtToEquity: 0.8, freeCashFlowMarginPct: 8,
        priceToEarnings: 14,
      },
    });
    expect(result.score).not.toBeNull();
    expect(result.score!).toBeGreaterThan(50);
    expect(result.coveragePct).toBe(100);
    expect(result.source).toBe('CVM DFP/ITR');
    expect(result.asOf).toBe('2026-09-30');
  });

  it('refuses a company score when financial coverage is too low', () => {
    const result = calculateFundamentalScore({
      assetClass: 'equity',
      metrics: { revenueGrowthPct: 12, operatingMarginPct: 18, priceToEarnings: 14 },
    });
    expect(result.score).toBeNull();
    expect(result.label).toBe('Cobertura insuficiente');
    expect(result.missingFactors.length).toBeGreaterThan(0);
  });

  it('uses a separate FII model and requires enough property/fund indicators', () => {
    const result = calculateFundamentalScore({
      assetClass: 'fii',
      metrics: {
        priceToNav: 0.95, dividendYield12mPct: 9, equityToAssetsPct: 75,
        debtToAssetsPct: 15, vacancyRatePct: 5, distributionCoveragePct: 100,
        dividendYield1mPct: 0.75,
      },
    });
    expect(result.score).not.toBeNull();
    expect(result.assetClass).toBe('fii');
    expect(result.coveragePct).toBe(100);
  });

  it('does not treat an ETF or BDR as an operating company', () => {
    for (const assetClass of ['etf', 'bdr'] as const) {
      const result = calculateFundamentalScore({ assetClass, metrics: { priceToEarnings: 12 } });
      expect(result.score).toBeNull();
      expect(result.label).toBe('Não aplicável');
      expect(result.reason).toContain('look-through');
    }
  });

  it('does not apply company metrics to crypto or fixed income', () => {
    const crypto = calculateFundamentalScore({ assetClass: 'crypto', metrics: { revenueGrowthPct: 40 } });
    const fixedIncome = calculateFundamentalScore({ assetClass: 'fixed_income', metrics: { returnOnEquityPct: 20 } });
    expect(crypto.score).toBeNull();
    expect(fixedIncome.score).toBeNull();
  });


  it('rejects negative leverage and out-of-range FII ratios', () => {
    const equity = calculateFundamentalScore({
      assetClass: 'equity',
      metrics: { revenueGrowthPct: 10, operatingMarginPct: 12, netMarginPct: 8, returnOnEquityPct: 12, debtToEquity: -1 },
    });
    expect(equity.score).toBeNull();
    expect(equity.missingFactors).toContain('Alavancagem dívida/patrimônio');
    const fii = calculateFundamentalScore({
      assetClass: 'fii',
      metrics: { priceToNav: 0, dividendYield12mPct: -2, equityToAssetsPct: 140, debtToAssetsPct: 20 },
    });
    expect(fii.score).toBeNull();
    expect(fii.coveragePct).toBe(15);
  });
\n  it('ignores non-finite inputs instead of scoring them', () => {
    const result = calculateFundamentalScore({
      assetClass: 'equity',
      metrics: {
        revenueGrowthPct: Number.NaN, operatingMarginPct: Infinity,
        netMarginPct: 5, returnOnEquityPct: 10, debtToEquity: 1,
      },
    });
    expect(result.score).toBeNull();
    expect(result.coveragePct).toBe(40);
  });
});
