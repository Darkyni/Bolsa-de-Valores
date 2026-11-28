export type FundDailyObservation = {
  competence_date: string;
  net_asset_value: string | number | null;
  subscriptions: string | number | null;
  redemptions: string | number | null;
};

export type FundHistoryPoint = {
  date: string;
  netAssetValue: number | null;
  netFlow: number;
};

function toFiniteNumber(value: string | number | null): number {
  if (value === null || value === '') return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Groups CVM daily observations by date. NAV and flows are additive across
 * subclasses; quota values and investor counts deliberately are not.
 */
export function aggregateFundHistory(rows: FundDailyObservation[]): FundHistoryPoint[] {
  const grouped = new Map<string, { netAssetValue: number; netFlow: number; hasNav: boolean }>();
  for (const row of rows) {
    const current = grouped.get(row.competence_date) ?? { netAssetValue: 0, netFlow: 0, hasNav: false };
    if (row.net_asset_value !== null) {
      current.netAssetValue += toFiniteNumber(row.net_asset_value);
      current.hasNav = true;
    }
    current.netFlow += toFiniteNumber(row.subscriptions) - toFiniteNumber(row.redemptions);
    grouped.set(row.competence_date, current);
  }
  return [...grouped.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, value]) => ({
      date,
      netAssetValue: value.hasNav ? Number(value.netAssetValue.toFixed(2)) : null,
      netFlow: Number(value.netFlow.toFixed(2)),
    }));
}
