export type PerformanceSnapshot = {
  id: string;
  reference_date: string;
  market_value: number | string;
  currency: string;
};
export type PerformanceCashFlow = {
  id?: string;
  reversal_of?: string | null;
  transaction_type: string;
  gross_amount: number | string;
  fees?: number | string | null;
  taxes?: number | string | null;
  fx_to_base?: number | string | null;
  happened_at: string;
};
export type PerformancePeriod = {
  startDate: string;
  endDate: string;
  startValue: number;
  endValue: number;
  netExternalFlow: number;
  profitLoss: number;
  returnPercent: number | null;
  flowCount: number;
};
export type PerformanceSummary = {
  periods: PerformancePeriod[];
  cumulativeReturnPercent: number | null;
  totalProfitLoss: number | null;
  totalExternalFlows: number;
  validPeriods: number;
};

const n = (value: number | string | null | undefined) => Number(value ?? 0);
const DAY = 86_400_000;
const externalFlow = (entry: PerformanceCashFlow) => {
  const gross = n(entry.gross_amount);
  const fees = n(entry.fees);
  const taxes = n(entry.taxes);
  const fx = n(entry.fx_to_base) > 0 ? n(entry.fx_to_base) : 1;
  if (![gross, fees, taxes, fx].every(Number.isFinite) || gross < 0 || fees < 0 || taxes < 0 || fx <= 0) return null;
  const net = (gross - fees - taxes) * fx;
  if (entry.transaction_type === 'contribution' || entry.transaction_type === 'transfer_in') return net;
  if (entry.transaction_type === 'withdrawal' || entry.transaction_type === 'transfer_out') return -(gross + fees + taxes) * fx;
  return null;
};
const utcDay = (value: string) => Date.parse(value.slice(0, 10) + 'T00:00:00.000Z');
const portfolioDay = (value: string) => {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return Number.NaN;
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '';
  return utcDay(part('year') + '-' + part('month') + '-' + part('day'));
};

export function calculateSnapshotPerformance(
  snapshots: PerformanceSnapshot[],
  transactions: PerformanceCashFlow[],
  baseCurrency: string,
): PerformanceSummary {
  const ordered = [...snapshots].sort((a, b) => a.reference_date.localeCompare(b.reference_date));
  const periods: PerformancePeriod[] = [];
  let cumulative = 1;
  let cumulativeValid = true;
  let totalProfitLoss = 0;
  let totalExternalFlows = 0;
  const reversedIds = new Set(transactions.flatMap((transaction) => transaction.reversal_of ? [transaction.reversal_of] : []));
  for (let index = 1; index < ordered.length; index += 1) {
    const previous = ordered[index - 1];
    const current = ordered[index];
    const startValue = n(previous.market_value);
    const endValue = n(current.market_value);
    const startDay = utcDay(previous.reference_date);
    const endDay = utcDay(current.reference_date);
    const span = (endDay - startDay) / DAY;
    if (![startValue, endValue, startDay, endDay].every(Number.isFinite) || startValue < 0 || endValue < 0 || span <= 0 || previous.currency !== baseCurrency || current.currency !== baseCurrency) {
      periods.push({ startDate: previous.reference_date, endDate: current.reference_date, startValue, endValue, netExternalFlow: 0, profitLoss: 0, returnPercent: null, flowCount: 0 });
      cumulativeValid = false;
      continue;
    }
    let netExternalFlow = 0;
    let weightedFlows = 0;
    let flowCount = 0;
    for (const transaction of transactions) {
      if (transaction.reversal_of || (transaction.id && reversedIds.has(transaction.id))) continue;
      const day = portfolioDay(transaction.happened_at);
      if (!Number.isFinite(day) || day <= startDay || day > endDay) continue;
      const flow = externalFlow(transaction);
      if (flow === null) continue;
      const weight = Math.max(0, Math.min(1, (endDay - day) / (endDay - startDay)));
      netExternalFlow += flow;
      weightedFlows += flow * weight;
      flowCount += 1;
    }
    const profitLoss = endValue - startValue - netExternalFlow;
    const denominator = startValue + weightedFlows;
    const returnPercent = denominator > 0 ? profitLoss / denominator * 100 : null;
    periods.push({ startDate: previous.reference_date, endDate: current.reference_date, startValue, endValue, netExternalFlow, profitLoss, returnPercent, flowCount });
    totalProfitLoss += profitLoss;
    totalExternalFlows += netExternalFlow;
    if (returnPercent === null || !Number.isFinite(returnPercent) || returnPercent <= -100) cumulativeValid = false;
    else if (cumulativeValid) cumulative *= 1 + returnPercent / 100;
  }
  const validPeriods = periods.filter((period) => period.returnPercent !== null).length;
  return {
    periods,
    cumulativeReturnPercent: ordered.length >= 2 && cumulativeValid && validPeriods === periods.length ? (cumulative - 1) * 100 : null,
    totalProfitLoss: ordered.length >= 2 && validPeriods === periods.length ? totalProfitLoss : null,
    totalExternalFlows,
    validPeriods,
  };
}
