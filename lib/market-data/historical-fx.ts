export type DatedPrice = { date: string; close: number };
export type DatedFxRate = { date: string; rate: number };

const isIsoDate = (value: string) => /^\\d{4}-\\d{2}-\\d{2}$/.test(value) && Number.isFinite(Date.parse(value + 'T00:00:00Z')) && new Date(value + 'T00:00:00Z').toISOString().slice(0, 10) === value;

/**
 * Converts historical prices using only the latest FX observation on or before
 * each market date. A rate older than maxAgeDays is rejected rather than
 * silently carried forward across a long provider outage.
 */
export function convertPricesWithHistoricalFx(
  prices: DatedPrice[],
  rates: DatedFxRate[],
  maxAgeDays = 7,
): DatedPrice[] | null {
  if (!prices.length || !rates.length || !Number.isFinite(maxAgeDays) || maxAgeDays < 0) return null;
  const validRates = rates
    .filter(rate =>
      /^\d{4}-\d{2}-\d{2}$/.test(rate.date) &&
      Number.isFinite(Date.parse(rate.date + 'T00:00:00Z')) &&
      new Date(rate.date + 'T00:00:00Z').toISOString().slice(0, 10) === rate.date &&
      Number.isFinite(rate.rate) && rate.rate > 0
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  if (!validRates.length) return null;

  let cursor = 0;
  let latest: DatedFxRate | null = null;
  const converted: DatedPrice[] = [];
  for (const price of prices) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(price.date) ||
      !Number.isFinite(price.close) || price.close <= 0
    ) return null;
    while (cursor < validRates.length && validRates[cursor].date <= price.date) {
      latest = validRates[cursor++];
    }
    if (!latest) return null;
    const ageDays = (Date.parse(price.date + 'T00:00:00Z') - Date.parse(latest.date + 'T00:00:00Z')) / 86400000;
    if (ageDays < 0 || ageDays > maxAgeDays) return null;
    converted.push({ date: price.date, close: price.close * latest.rate });
  }
  return converted.every(point => Number.isFinite(point.close) && point.close > 0) ? converted : null;
}
