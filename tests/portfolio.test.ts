import { describe, expect, it } from "vitest";
import { analyzePortfolio, calculatePortfolioReturn } from "../lib/analytics/portfolio";

describe("portfolio analytics", () => {
  it("calculates weights and concentration", () => {
    const result = analyzePortfolio([{ id: "A", value: 75, currency: "BRL" }, { id: "B", value: 25, currency: "BRL" }]);
    expect(result.totalValue).toBe(100);
    expect(result.positions.map((p) => p.weight)).toEqual([0.75, 0.25]);
    expect(result.concentration).toBeCloseTo(0.625);
    expect(result.effectivePositions).toBeCloseTo(1.6);
  });
  it("warns about mixed currencies", () => {
    expect(analyzePortfolio([{ id: "A", value: 1, currency: "BRL" }, { id: "B", value: 1, currency: "USD" }]).warnings).toHaveLength(1);
  });
  it("calculates weighted portfolio return", () => {
    expect(calculatePortfolioReturn([0.5, 0.5], [0.1, -0.02])).toBeCloseTo(0.04);
  });
  it("rejects inconsistent or invalid inputs", () => {
    expect(calculatePortfolioReturn([1], [0, 1])).toBeNull();
    expect(calculatePortfolioReturn([0, 0], [0.1, 0.2])).toBeNull();
  });
});
