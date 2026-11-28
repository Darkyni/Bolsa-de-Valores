import { describe, expect, it } from "vitest";
import { calculateFixedIncomeScenario } from "../lib/fixed-income/scenarios";

describe("fixed-income scenario engine", () => {
  it("calculates a positive net result and tax deductions", () => {
    const result = calculateFixedIncomeScenario({ principal: 1000, annualRate: 12, days: 365, product: "prefixado" });
    expect(result).not.toBeNull();
    expect(result!.grossValue).toBeGreaterThan(1000);
    expect(result!.incomeTax).toBeGreaterThan(0);
    expect(result!.netValue).toBeLessThan(result!.grossValue);
  });
  it("applies IOF in the first 30 days", () => {
    const result = calculateFixedIncomeScenario({ principal: 1000, annualRate: 12, days: 10, product: "prefixado" });
    expect(result!.iof).toBeGreaterThan(0);
  });
  it("rejects invalid inputs and missing CDI assumptions", () => {
    expect(calculateFixedIncomeScenario({ principal: 0, annualRate: 10, days: 10, product: "prefixado" })).toBeNull();
    expect(calculateFixedIncomeScenario({ principal: 1000, annualRate: 0, days: 365, product: "cdi" })).toBeNull();
  });
});
