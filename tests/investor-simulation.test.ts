import { describe, expect, it } from 'vitest';
import { simulateInvestorPlan } from '../lib/investor/simulation';

describe('Krypton Investor projections', () => {
  it('adds monthly contributions without inventing returns', () => {
    const result = simulateInvestorPlan({
      initialCapital: 1000, monthlyContribution: 100, annualReturnPercent: 0,
      annualInflationPercent: 0, annualFeePercent: 0, years: 2,
    });
    expect(result.finalBalance).toBe(3400);
    expect(result.contributedCapital).toBe(3400);
    expect(result.nominalGain).toBe(0);
    expect(result.finalRealBalance).toBe(3400);
  });

  it('deflates nominal balance to purchasing power in today currency', () => {
    const result = simulateInvestorPlan({
      initialCapital: 10000, monthlyContribution: 0, annualReturnPercent: 0,
      annualInflationPercent: 5, annualFeePercent: 0, years: 2,
    });
    expect(result.finalBalance).toBe(10000);
    expect(result.finalRealBalance).toBeCloseTo(10000 / 1.05 ** 2, 8);
  });

  it('applies annual fees as a drag on the assumed return', () => {
    const withoutFee = simulateInvestorPlan({
      initialCapital: 10000, monthlyContribution: 0, annualReturnPercent: 10,
      annualInflationPercent: 0, annualFeePercent: 0, years: 1,
    });
    const withFee = simulateInvestorPlan({
      initialCapital: 10000, monthlyContribution: 0, annualReturnPercent: 10,
      annualInflationPercent: 0, annualFeePercent: 2, years: 1,
    });
    expect(withFee.finalBalance).toBeLessThan(withoutFee.finalBalance);
    expect(withoutFee.finalBalance).toBeCloseTo(11000, 6);
  });

  it('rejects invalid horizons and negative contributions', () => {
    expect(() => simulateInvestorPlan({
      initialCapital: 0, monthlyContribution: -1, annualReturnPercent: 5,
      annualInflationPercent: 4, annualFeePercent: 0, years: 10,
    })).toThrow();
    expect(() => simulateInvestorPlan({
      initialCapital: 0, monthlyContribution: 100, annualReturnPercent: 5,
      annualInflationPercent: 4, annualFeePercent: 0, years: 25,
    })).toThrow();
  });
});
