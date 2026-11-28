export type PortfolioPosition = {
  id: string;
  value: number;
  currency: string;
  dailyReturns?: number[];
};

export type PortfolioSnapshot = {
  /** Null when positions use different currencies and no FX conversion was supplied. */
  totalValue: number | null;
  positions: Array<{ id: string; value: number; weight: number | null; currency: string }>;
  concentration: number | null;
  effectivePositions: number | null;
  warnings: string[];
};

/** Snapshot analytics for a hypothetical portfolio. Values must already be converted to one base currency. */
export function analyzePortfolio(positions: PortfolioPosition[]): PortfolioSnapshot {
  const warnings: string[] = [];
  const valid = positions.filter((p) => Number.isFinite(p.value) && p.value > 0 && p.id.trim().length > 0);
  if (valid.length !== positions.length) warnings.push("Posições inválidas ou sem valor positivo foram excluídas.");
  const currencies = new Set(valid.map((p) => p.currency.toUpperCase()));
  const comparable = currencies.size <= 1;
  if (!comparable) warnings.push("Há moedas diferentes. Converta todos os valores para uma moeda-base antes de calcular pesos e concentração.");
  const total = valid.reduce((sum, p) => sum + p.value, 0);
  const totalValue = comparable ? total : null;
  const mapped = valid.map((p) => ({ id: p.id, value: p.value, currency: p.currency.toUpperCase(), weight: comparable && total > 0 ? p.value / total : null }));
  const concentration = comparable && total > 0 ? mapped.reduce((sum, p) => sum + (p.weight ?? 0) ** 2, 0) : null;
  return {
    totalValue,
    positions: mapped,
    concentration,
    effectivePositions: concentration !== null && concentration > 0 ? 1 / concentration : null,
    warnings,
  };
}

export function calculatePortfolioReturn(weights: number[], assetReturns: number[]): number | null {
  if (weights.length === 0 || weights.length !== assetReturns.length) return null;
  if (weights.some((w) => !Number.isFinite(w) || w < 0) || assetReturns.some((r) => !Number.isFinite(r))) return null;
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return null;
  return weights.reduce((total, weight, i) => total + (weight / sum) * assetReturns[i], 0);
}
