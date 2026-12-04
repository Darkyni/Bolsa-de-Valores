import { describe, expect, it } from 'vitest';
import { calculateInvestorLedger } from '../lib/investor/ledger';

const row = (id: string, type: string, quantity: number, gross: number, fees = 0, fx = 1) => ({
  id, asset_id: 'asset-a', transaction_type: type, quantity, unit_price: null,
  gross_amount: gross, fees, taxes: 0, fx_to_base: fx, currency: 'BRL',
  happened_at: `2026-01-0${id}T12:00:00.000Z`,
});

describe('Krypton Investor ledger consolidation', () => {
  it('calculates weighted average cost after multiple purchases', () => {
    const result = calculateInvestorLedger([
      row('1', 'buy', 10, 100), row('2', 'buy', 10, 200, 2),
    ]);
    expect(result.positions[0].quantity).toBe(20);
    expect(result.positions[0].costBasis).toBe(302);
    expect(result.positions[0].averageCost).toBe(15.1);
  });

  it('realizes profit on partial sales and retains remaining cost basis', () => {
    const result = calculateInvestorLedger([
      row('1', 'buy', 10, 100), row('2', 'sell', 4, 60, 1),
    ]);
    expect(result.positions[0].quantity).toBe(6);
    expect(result.positions[0].costBasis).toBe(60);
    expect(result.positions[0].realizedPnl).toBe(19);
    expect(result.realizedPnlBase).toBe(19);
  });

  it('does not allow a sale larger than the available position', () => {
    const result = calculateInvestorLedger([row('1', 'sell', 1, 20)]);
    expect(result.positions[0].quantity).toBe(0);
    expect(result.warnings).toHaveLength(1);
  });

  it('handles split and bonus without inventing additional cost basis', () => {
    const result = calculateInvestorLedger([
      row('1', 'buy', 10, 100), row('2', 'split', 2, 0), row('3', 'bonus', 5, 0),
    ]);
    expect(result.positions[0].quantity).toBe(25);
    expect(result.positions[0].costBasis).toBe(100);
    expect(result.positions[0].averageCost).toBe(4);
  });

  it('keeps dividends separate from the cost basis and calculates net income', () => {
    const result = calculateInvestorLedger([
      row('1', 'buy', 10, 100), row('2', 'dividend', 0, 8, 1),
    ]);
    expect(result.positions[0].costBasis).toBe(100);
    expect(result.positions[0].income).toBe(7);
    expect(result.incomeBase).toBe(7);
  });

  it('settles buys, sales and fees in the portfolio cash balance', () => {
    const result = calculateInvestorLedger([
      row('1', 'buy', 10, 100), row('2', 'sell', 4, 60, 1),
    ]);
    expect(result.cashByCurrency.BRL).toBe(-41);
    expect(result.cashInBaseCurrency).toBe(-41);
  });

  it('subtracts transfer fees from the net cash movement', () => {
    const deposit = { ...row('1', 'contribution', 0, 100, 2), asset_id: null };
    const result = calculateInvestorLedger([deposit]);
    expect(result.cashByCurrency.BRL).toBe(98);
  });

  it('converts foreign currency cash flows using the recorded transaction FX', () => {
    const foreign = { ...row('1', 'contribution', 0, 100, 0, 5), asset_id: null, currency: 'USD' };
    const result = calculateInvestorLedger([foreign], 'BRL');
    expect(result.cashByCurrency.USD).toBe(100);
    expect(result.cashInBaseCurrency).toBe(500);
  });
});
