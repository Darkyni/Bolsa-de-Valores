import { describe, expect, it } from 'vitest';
import { compareCdbScenarios, incomeTaxRate, iofRate } from '../lib/finance/fixed-income';

describe('fixed income educational comparator', () => {
  it('applies the regressive income tax brackets', () => {
    expect(incomeTaxRate(180)).toBe(22.5);
    expect(incomeTaxRate(181)).toBe(20);
    expect(incomeTaxRate(361)).toBe(17.5);
    expect(incomeTaxRate(721)).toBe(15);
  });

  it('applies IOF only before day 30', () => {
    expect(iofRate(1)).toBe(96);
    expect(iofRate(29)).toBeCloseTo(3.3333333333);
    expect(iofRate(30)).toBe(0);
  });

  it('returns finite net scenarios and explicit assumptions', () => {
    const result = compareCdbScenarios({ principal: 10000, days: 365, cdiAnnualPct: 10, cdiMultiplierPct: 100, fixedAnnualPct: 11 });
    expect(result.cdi.netAmount).toBeGreaterThan(10000);
    expect(result.fixed.netAmount).toBeGreaterThan(result.cdi.netAmount);
    expect(result.assumptions.length).toBeGreaterThanOrEqual(5);
    expect(result.fixed.iof).toBe(0);
  });

  it('rejects invalid principal and term', () => {
    expect(() => compareCdbScenarios({ principal: 0, days: 365, cdiAnnualPct: 10, cdiMultiplierPct: 100, fixedAnnualPct: 11 })).toThrow();
    expect(() => compareCdbScenarios({ principal: 1000, days: 0, cdiAnnualPct: 10, cdiMultiplierPct: 100, fixedAnnualPct: 11 })).toThrow();
  });
});
