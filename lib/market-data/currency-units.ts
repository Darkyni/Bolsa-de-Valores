export type ProviderCurrencyUnit = {
  currency: string | null;
  providerCurrency: string | null;
  priceScale: number;
  unit: "native" | "pence";
};

/**
 * Yahoo Finance reports London Stock Exchange quotes in GBp/GBX (pence).
 * Normalize them to GBP before applying GBP/BRL historical FX.
 */
export function normalizeProviderCurrency(providerCurrency: string | null | undefined): ProviderCurrencyUnit {
  if (providerCurrency === "GBp" || providerCurrency === "GBX") {
    return { currency: "GBP", providerCurrency, priceScale: 0.01, unit: "pence" };
  }
  return {
    currency: providerCurrency ?? null,
    providerCurrency: providerCurrency ?? null,
    priceScale: 1,
    unit: "native",
  };
}

export function scaleProviderPrice(value: number | null, scale: number): number | null {
  return value === null ? null : value * scale;
}
