import type { InvestorPosition } from './ledger';
import { calculatePortfolioValuation, type InvestorValuationQuote } from './valuation';

export type AllocationAsset = { id: string; asset_class: string; symbol: string; name: string };
export type AllocationGroup = { key: string; label: string; value: number; percent: number };
export type InvestorAllocation = {
  complete: boolean;
  totalMarketValue: number;
  groups: AllocationGroup[];
  largestAsset: { symbol: string; percent: number } | null;
  largestClass: { label: string; percent: number } | null;
  missingAssets: string[];
  missingCurrencies: string[];
};

const CLASS_LABELS: Record<string, string> = {
  equity: 'Ações', fii: 'Fundos imobiliários', crypto: 'Criptoativos',
  fixed_income: 'Renda fixa', treasury: 'Tesouro', fund: 'Fundos',
  etf: 'ETFs', bdr: 'BDRs', cash: 'Caixa', other: 'Outros ativos',
};

export function calculateInvestorAllocation(
  positions: InvestorPosition[],
  assets: AllocationAsset[],
  quotes: Record<string, InvestorValuationQuote | undefined>,
  cashByCurrency: Record<string, number>,
  baseCurrency: string,
  fxRates: Record<string, number>,
): InvestorAllocation {
  const valuation = calculatePortfolioValuation(positions, quotes, cashByCurrency, baseCurrency, fxRates);
  const missingAssetMetadata = positions.filter((position) => !assets.some((asset) => asset.id === position.assetId)).map((position) => position.assetId);
  if (!valuation.complete || valuation.marketValue <= 0 || missingAssetMetadata.length > 0) {
    return {
      complete: false, totalMarketValue: valuation.marketValue, groups: [],
      largestAsset: null, largestClass: null,
      missingAssets: [...new Set([...valuation.missingAssets, ...missingAssetMetadata])], missingCurrencies: valuation.missingCurrencies,
    };
  }

  const classValues = new Map<string, number>();
  const assetValues: Array<{ symbol: string; value: number }> = [];
  for (const position of positions) {
    const asset = assets.find((item) => item.id === position.assetId);
    const quote = quotes[position.assetId];
    if (!asset || !quote) continue;
    const fx = quote.currency === baseCurrency ? 1 : fxRates[quote.currency];
    const value = position.quantity * quote.price * fx;
    classValues.set(asset.asset_class, (classValues.get(asset.asset_class) ?? 0) + value);
    assetValues.push({ symbol: asset.symbol, value });
  }
  if (Math.abs(valuation.cashBalance) > 0.00000001) classValues.set('cash', (classValues.get('cash') ?? 0) + valuation.cashBalance);

  const groups = [...classValues.entries()].map(([key, value]) => ({
    key,
    label: key === 'cash' ? 'Caixa líquido' : CLASS_LABELS[key] ?? key,
    value,
    percent: value / valuation.marketValue * 100,
  })).sort((a, b) => b.value - a.value);
  const largestAsset = assetValues.sort((a, b) => b.value - a.value)[0];
  const largestClass = groups[0];
  return {
    complete: true,
    totalMarketValue: valuation.marketValue,
    groups,
    largestAsset: largestAsset ? { symbol: largestAsset.symbol, percent: largestAsset.value / valuation.marketValue * 100 } : null,
    largestClass: largestClass ? { label: largestClass.label, percent: largestClass.percent } : null,
    missingAssets: [],
    missingCurrencies: [],
  };
}
