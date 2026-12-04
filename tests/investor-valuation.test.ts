import { describe, expect, it } from 'vitest';
import { calculatePortfolioValuation } from '../lib/investor/valuation';
import type { InvestorPosition } from '../lib/investor/ledger';

const position = (assetId: string, currency: string, quantity: number, costBasisBase: number): InvestorPosition => ({
  assetId, quantity, currency, costBasisBase, averageCost: 10, costBasis: 100,
  realizedPnl: 0, realizedPnlBase: 0, income: 0, incomeBase: 0, fees: 0, lastOperationAt: '2026-01-01',
});

describe('Krypton Investor valuation', () => {
  it('converts securities and cash into the portfolio base currency', () => {
    const result = calculatePortfolioValuation(
      [position('brl', 'BRL', 10, 100), position('usd', 'USD', 2, 50)],
      { brl: { price: 12, currency: 'BRL' }, usd: { price: 20, currency: 'USD' } },
      { BRL: 50, USD: 10 },
      'BRL',
      { USD: 5 },
    );
    expect(result.complete).toBe(true);
    expect(result.securitiesValue).toBe(320);
    expect(result.cashBalance).toBe(100);
    expect(result.marketValue).toBe(420);
    expect(result.investedCapital).toBe(150);
  });

  it('blocks snapshots when an asset quote is missing or uses another currency', () => {
    const result = calculatePortfolioValuation(
      [position('asset', 'BRL', 5, 50)],
      { asset: { price: 10, currency: 'USD' } },
      { BRL: 0 },
      'BRL',
      {},
    );
    expect(result.complete).toBe(false);
    expect(result.missingAssets).toEqual(['asset']);
  });

  it('blocks snapshots when a foreign cash currency has no FX rate', () => {
    const result = calculatePortfolioValuation([], {}, { EUR: 100 }, 'BRL', {});
    expect(result.complete).toBe(false);
    expect(result.missingCurrencies).toEqual(['EUR']);
  });
});
