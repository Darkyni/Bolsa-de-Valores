export type FundLatestObservation = {
  competence_date: string;
  net_asset_value: string | number | null;
  quota_value: string | number | null;
  subscriptions: string | number | null;
  redemptions: string | number | null;
  investor_count: string | number | null;
};

export type FundLatestSummary = {
  competence_date: string;
  net_asset_value: number | null;
  quota_value: number | null;
  subscriptions: number | null;
  redemptions: number | null;
  investor_count: number | null;
};

export type FundClassDailyObservation = FundLatestObservation & {
  cnpj_fundo_classe: string;
};

function finite(value: string | number | null): number | null {
  if (value === null || value === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * Sums only additive measures across subclasses on the latest competence date.
 * Quota value and investor count are not additive and are withheld when multiple
 * subclass observations exist, avoiding misleading totals or arbitrary selection.
 */
export function summarizeLatestFundObservations(rows: FundLatestObservation[]): FundLatestSummary | null {
  if (rows.length === 0) return null;
  const valid = rows.filter((row) => /^\d{4}-\d{2}-\d{2}$/.test(row.competence_date));
  if (valid.length === 0) return null;
  const latestDate = valid.reduce((latest, row) => row.competence_date > latest ? row.competence_date : latest, valid[0].competence_date);
  const latest = valid.filter((row) => row.competence_date === latestDate);
  const sumAvailable = (values: Array<string | number | null>) => {
    const parsed = values.map(finite).filter((value): value is number => value !== null);
    return parsed.length ? Number(parsed.reduce((sum, value) => sum + value, 0).toFixed(6)) : null;
  };
  const singleSubclass = latest.length === 1;
  return {
    competence_date: latestDate,
    net_asset_value: sumAvailable(latest.map((row) => row.net_asset_value)),
    quota_value: singleSubclass ? finite(latest[0].quota_value) : null,
    subscriptions: sumAvailable(latest.map((row) => row.subscriptions)),
    redemptions: sumAvailable(latest.map((row) => row.redemptions)),
    investor_count: singleSubclass ? finite(latest[0].investor_count) : null,
  };
}

/** Groups one batched CVM daily-report response by fund/class before summarizing. */
export function summarizeLatestFundObservationsByClass(
  rows: FundClassDailyObservation[],
): Record<string, FundLatestSummary | null> {
  const grouped = new Map<string, FundLatestObservation[]>();
  for (const row of rows) {
    const key = row.cnpj_fundo_classe.replace(/\D/g, "");
    if (!key) continue;
    const group = grouped.get(key) ?? [];
    group.push(row);
    grouped.set(key, group);
  }
  return Object.fromEntries(
    [...grouped.entries()].map(([key, observations]) => [key, summarizeLatestFundObservations(observations)]),
  );
}
