import type { InvestorPosition } from './ledger';

export type InvestorValuationQuote = { price: number; currency: string };
export type InvestorValuationResult = {
  complete: boolean;
  missingAssets: string[];
  missingCurrencies: string[];
  investedCapital: number;
  securitiesValue: number;
  cashBalance: number;
  marketValue: number;
  error: string | null;
};

export function calculatePortfolioValuation(
  positions: InvestorPosition[],
  quotesByAssetId: Record<string, InvestorValuationQuote | undefined>,
  cashByCurrency: Record<string, number>,
  baseCurrency: string,
  fxRates: Record<string, number>,
): InvestorValuationResult {
  const missingAssets: string[] = [];
  const missingCurrencies = new Set<string>();
  let investedCapital = 0;
  let securitiesValue = 0;
  let cashBalance = 0;

  for (const position of positions) {
    const quote = quotesByAssetId[position.assetId];
    if (!quote || quote.currency !== position.currency || !Number.isFinite(quote.price) || quote.price < 0) {
      missingAssets.push(position.assetId);
      continue;
    }
    const fx = quote.currency === baseCurrency ? 1 : fxRates[quote.currency];
    if (!Number.isFinite(fx) || fx <= 0) {
      missingCurrencies.add(quote.currency);
      continue;
    }
    investedCapital += position.costBasisBase;
    securitiesValue += position.quantity * quote.price * fx;
  }

  for (const [currency, amount] of Object.entries(cashByCurrency)) {
    const fx = currency === baseCurrency ? 1 : fxRates[currency];
    if (!Number.isFinite(fx) || fx <= 0) {
      missingCurrencies.add(currency);
      continue;
    }
    if (!Number.isFinite(amount)) {
      return { complete: false, missingAssets, missingCurrencies: [...missingCurrencies], investedCapital, securitiesValue, cashBalance, marketValue: 0, error: 'Saldo de caixa contém valor inválido.' };
    }
    cashBalance += amount * fx;
  }

  const marketValue = securitiesValue + cashBalance;
  const complete = missingAssets.length === 0 && missingCurrencies.size === 0 && Number.isFinite(marketValue) && marketValue >= 0;
  return {
    complete,
    missingAssets,
    missingCurrencies: [...missingCurrencies],
    investedCapital,
    securitiesValue,
    cashBalance,
    marketValue,
    error: marketValue < 0 ? 'O valor de mercado consolidado ficou negativo; revise o saldo de caixa.' : null,
  };
}
