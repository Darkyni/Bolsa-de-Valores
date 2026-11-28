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

function finiteNumberOrNull(value: string | number | null): number | null {
  if (value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function finiteNumberOrZero(value: string | number | null): number {
  return finiteNumberOrNull(value) ?? 0;
}

/**
 * Groups CVM daily observations by date. NAV and flows are additive across
 * subclasses; quota values and investor counts deliberately are not.
 * Invalid/missing NAV observations are excluded rather than converted to zero.
 */
export function aggregateFundHistory(rows: FundDailyObservation[]): FundHistoryPoint[] {
  const grouped = new Map<string, { netAssetValue: number; netFlow: number; hasNav: boolean }>();
  for (const row of rows) {
    const current = grouped.get(row.competence_date) ?? { netAssetValue: 0, netFlow: 0, hasNav: false };
    const nav = finiteNumberOrNull(row.net_asset_value);
    if (nav !== null) {
      current.netAssetValue += nav;
      current.hasNav = true;
    }
    current.netFlow += finiteNumberOrZero(row.subscriptions) - finiteNumberOrZero(row.redemptions);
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
