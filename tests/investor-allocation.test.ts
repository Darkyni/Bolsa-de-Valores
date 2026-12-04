import { describe, expect, it } from 'vitest';
import { calculateInvestorAllocation } from '../lib/investor/allocation';
import type { InvestorPosition } from '../lib/investor/ledger';

const pos = (assetId: string, currency: string, quantity: number, costBasisBase = 0): InvestorPosition => ({
  assetId, quantity, currency, costBasisBase, averageCost: 10, costBasis: 100,
  realizedPnl: 0, realizedPnlBase: 0, income: 0, incomeBase: 0, fees: 0, lastOperationAt: '2026-01-01',
});

describe('Krypton Investor allocation and concentration', () => {
  it('groups market value by asset class and includes net cash', () => {
    const result = calculateInvestorAllocation(
      [pos('a', 'BRL', 10), pos('b', 'BRL', 5)],
      [
        { id: 'a', asset_class: 'equity', symbol: 'AAA3', name: 'Ação A' },
        { id: 'b', asset_class: 'fii', symbol: 'BBBB11', name: 'FII B' },
      ],
      { a: { price: 10, currency: 'BRL' }, b: { price: 20, currency: 'BRL' } },
      { BRL: 100 }, 'BRL', {},
    );
    expect(result.complete).toBe(true);
    expect(result.totalMarketValue).toBe(300);
    expect(result.groups.find((group) => group.key === 'equity')?.percent).toBeCloseTo(100 / 3, 10);
    expect(result.groups.find((group) => group.key === 'cash')?.percent).toBeCloseTo(100 / 3, 8);
    expect(result.largestAsset?.symbol).toBe('AAA3');
  });

  it('converts foreign assets before comparing concentration', () => {
    const result = calculateInvestorAllocation(
      [pos('usd', 'USD', 2), pos('brl', 'BRL', 10)],
      [
        { id: 'usd', asset_class: 'equity', symbol: 'USCO', name: 'US Co' },
        { id: 'brl', asset_class: 'equity', symbol: 'BRCO3', name: 'BR Co' },
      ],
      { usd: { price: 10, currency: 'USD' }, brl: { price: 20, currency: 'BRL' } },
      { BRL: 0 }, 'BRL', { USD: 5 },
    );
    expect(result.complete).toBe(true);
    expect(result.totalMarketValue).toBe(300);
    expect(result.largestAsset?.symbol).toBe('BRCO3');
  });

  it('does not publish percentages when quote coverage is incomplete', () => {
    const result = calculateInvestorAllocation(
      [pos('missing', 'BRL', 3)],
      [{ id: 'missing', asset_class: 'equity', symbol: 'MISS3', name: 'Missing' }],
      {}, { BRL: 0 }, 'BRL', {},
    );
    expect(result.complete).toBe(false);
    expect(result.groups).toHaveLength(0);
    expect(result.missingAssets).toEqual(['missing']);
  });
});
