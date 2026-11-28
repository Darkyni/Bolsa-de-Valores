export type DatedValue = { date: string; value: number | null };

export type ReturnObservation = {
  date: string;
  value: number;
  returnPercent: number;
};

export type PerformanceMetrics = {
  observations: number;
  periodStart: string;
  periodEnd: string;
  cumulativeReturnPercent: number;
  annualizedReturnPercent: number | null;
  annualizedVolatilityPercent: number | null;
  maximumDrawdownPercent: number;
  bestPeriodPercent: number;
  worstPeriodPercent: number;
  positivePeriods: number;
  negativePeriods: number;
  coveragePercent: number;
  warnings: string[];
};

export type PerformanceOptions = {
  periodsPerYear?: number;
  minimumObservations?: number;
};

/**
 * Calculates price-series performance from positive, finite observations.
 * This is price return only: callers must not label it total return unless
 * distributions, splits and other corporate actions were adjusted upstream.
 */
export function calculatePerformance(
  input: DatedValue[],
  options: PerformanceOptions = {},
): PerformanceMetrics | null {
  const periodsPerYear = options.periodsPerYear ?? 252;
  const minimumObservations = options.minimumObservations ?? 3;
  if (!Number.isInteger(periodsPerYear) || periodsPerYear <= 0) {
    throw new Error('periodsPerYear deve ser um inteiro positivo.');
  }
  if (!Number.isInteger(minimumObservations) || minimumObservations < 2) {
    throw new Error('minimumObservations deve ser um inteiro maior ou igual a 2.');
  }

  const valid = input
    .filter((point): point is { date: string; value: number } =>
      /^\d{4}-\d{2}-\d{2}$/.test(point.date)
      && point.value !== null
      && Number.isFinite(point.value)
      && point.value > 0
    )
    .sort((a, b) => a.date.localeCompare(b.date));

  const deduplicated = valid.filter((point, index) =>
    index === 0 || point.date !== valid[index - 1].date
  );
  if (deduplicated.length < minimumObservations) return null;

  const returns: ReturnObservation[] = [];
  for (let index = 1; index < deduplicated.length; index += 1) {
    const previous = deduplicated[index - 1];
    const current = deduplicated[index];
    const returnPercent = (current.value / previous.value - 1) * 100;
    if (Number.isFinite(returnPercent)) {
      returns.push({ date: current.date, value: current.value, returnPercent });
    }
  }
  if (returns.length < minimumObservations - 1) return null;

  const first = deduplicated[0];
  const last = deduplicated[deduplicated.length - 1];
  const elapsedDays = (Date.parse(`${last.date}T12:00:00Z`) - Date.parse(`${first.date}T12:00:00Z`)) / 86_400_000;
  const cumulativeReturnPercent = (last.value / first.value - 1) * 100;
  const annualizedReturnPercent = elapsedDays > 0
    ? (Math.pow(last.value / first.value, 365.2425 / elapsedDays) - 1) * 100
    : null;

  const mean = returns.reduce((sum, item) => sum + item.returnPercent, 0) / returns.length;
  const variance = returns.reduce((sum, item) => sum + Math.pow(item.returnPercent - mean, 2), 0) / (returns.length - 1);
  const annualizedVolatilityPercent = Math.sqrt(variance) * Math.sqrt(periodsPerYear);

  let peak = first.value;
  let maximumDrawdownPercent = 0;
  for (const point of deduplicated) {
    peak = Math.max(peak, point.value);
    maximumDrawdownPercent = Math.min(maximumDrawdownPercent, (point.value / peak - 1) * 100);
  }

  const warnings: string[] = [
    'Retorno calculado apenas pela variação da série de valores; distribuições e eventos corporativos podem não estar incluídos.',
    'Volatilidade anualizada depende da frequência real das observações e do parâmetro periodsPerYear.',
  ];
  if (deduplicated.length !== input.length) {
    warnings.push('Observações inválidas, nulas ou duplicadas foram excluídas; a cobertura deve ser verificada.');
  }
  if (elapsedDays < 30) {
    warnings.push('Janela inferior a 30 dias: a taxa anualizada pode amplificar movimentos de curto prazo.');
  }

  return {
    observations: deduplicated.length,
    periodStart: first.date,
    periodEnd: last.date,
    cumulativeReturnPercent,
    annualizedReturnPercent,
    annualizedVolatilityPercent,
    maximumDrawdownPercent,
    bestPeriodPercent: Math.max(...returns.map(item => item.returnPercent)),
    worstPeriodPercent: Math.min(...returns.map(item => item.returnPercent)),
    positivePeriods: returns.filter(item => item.returnPercent > 0).length,
    negativePeriods: returns.filter(item => item.returnPercent < 0).length,
    coveragePercent: input.length ? deduplicated.length / input.length * 100 : 0,
    warnings,
  };
}

export function calculatePeriodReturns(input: DatedValue[]): ReturnObservation[] {
  const valid = input
    .filter((point): point is { date: string; value: number } =>
      /^\d{4}-\d{2}-\d{2}$/.test(point.date)
      && point.value !== null
      && Number.isFinite(point.value)
      && point.value > 0
    )
    .sort((a, b) => a.date.localeCompare(b.date));
  const unique = valid.filter((point, index) => index === 0 || point.date !== valid[index - 1].date);
  return unique.slice(1).map((point, index) => ({
    date: point.date,
    value: point.value,
    returnPercent: (point.value / unique[index].value - 1) * 100,
  }));
}
