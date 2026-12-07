import { describe, expect, it } from "vitest";
import { normalizeProviderCurrency, scaleProviderPrice } from "../lib/market-data/currency-units";

describe("provider currency units", () => {
  it("converts GBp/GBX quote units into GBP before FX conversion", () => {
    for (const providerCurrency of ["GBp", "GBX"]) {
      const unit = normalizeProviderCurrency(providerCurrency);
      expect(unit).toMatchObject({ currency: "GBP", priceScale: 0.01, unit: "pence" });
      expect(scaleProviderPrice(14568, unit.priceScale)).toBe(145.68);
    }
  });

  it("preserves native currency values without rescaling", () => {
    const unit = normalizeProviderCurrency("USD");
    expect(unit).toMatchObject({ currency: "USD", priceScale: 1, unit: "native" });
    expect(scaleProviderPrice(85.45, unit.priceScale)).toBe(85.45);
    expect(scaleProviderPrice(null, unit.priceScale)).toBeNull();
  });
});
