import { z } from 'zod';

/**
 * Transparent educational scoring model. It is not a forecast, suitability test,
 * investment recommendation, or substitute for reading the underlying data.
 */
export const InvestmentMetricsSchema = z.object({
  annualReturnPct: z.number().finite().min(-100).max(500).nullable(),
  volatilityPct: z.number().finite().min(0).max(300).nullable(),
  maxDrawdownPct: z.number().finite().min(-100).max(0).nullable(),
  expenseRatioPct: z.number().finite().min(0).max(30).nullable(),
  liquidityDays: z.number().finite().int().min(0).max(3650).nullable(),
  benchmarkExcessPct: z.number().finite().min(-200).max(200).nullable(),
});

export type InvestmentMetrics = z.infer<typeof InvestmentMetricsSchema>;
export type ScoreDimension = {
  key: keyof InvestmentMetrics;
  label: string;
  weight: number;
  score: number | null;
  explanation: string;
};
export type InvestmentScore = {
  score: number | null;
  coveragePct: number;
  dimensions: ScoreDimension[];
  classification: 'insufficient' | 'fragile' | 'moderate' | 'strong';
  disclaimer: string;
};

const DIMENSIONS: Array<{ key: keyof InvestmentMetrics; label: string; weight: number; explanation: string; evaluate: (value: number) => number }> = [
  { key: 'annualReturnPct', label: 'Retorno anual', weight: 20, explanation: 'Avalia retorno histórico informado; não projeta retorno futuro.', evaluate: (v) => clamp((v + 5) * 5, 0, 100) },
  { key: 'volatilityPct', label: 'Volatilidade', weight: 20, explanation: 'Menor oscilação histórica recebe pontuação maior.', evaluate: (v) => clamp(100 - v * 2.5, 0, 100) },
  { key: 'maxDrawdownPct', label: 'Perda máxima (drawdown)', weight: 20, explanation: 'Quedas históricas menos profundas recebem pontuação maior.', evaluate: (v) => clamp(100 + v * 2, 0, 100) },
  { key: 'expenseRatioPct', label: 'Custos', weight: 15, explanation: 'Taxas recorrentes menores recebem pontuação maior.', evaluate: (v) => clamp(100 - v * 20, 0, 100) },
  { key: 'liquidityDays', label: 'Liquidez', weight: 10, explanation: 'Menor prazo informado para conversão em recursos recebe pontuação maior.', evaluate: (v) => clamp(100 - v * 2, 0, 100) },
  { key: 'benchmarkExcessPct', label: 'Excesso sobre benchmark', weight: 15, explanation: 'Compara o retorno informado com o benchmark no mesmo período.', evaluate: (v) => clamp(50 + v * 5, 0, 100) },
];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function calculateInvestmentScore(input: InvestmentMetrics): InvestmentScore {
  const metrics = InvestmentMetricsSchema.parse(input);
  const dimensions = DIMENSIONS.map((dimension) => {
    const value = metrics[dimension.key];
    return {
      key: dimension.key,
      label: dimension.label,
      weight: dimension.weight,
      score: value === null ? null : Math.round(dimension.evaluate(value) * 10) / 10,
      explanation: dimension.explanation,
    };
  });
  const available = dimensions.filter((dimension) => dimension.score !== null);
  const availableWeight = available.reduce((sum, dimension) => sum + dimension.weight, 0);
  const coveragePct = Math.round(availableWeight);
  const score = available.length < 3
    ? null
    : Math.round(available.reduce((sum, dimension) => sum + (dimension.score ?? 0) * dimension.weight, 0) / availableWeight);
  const classification = score === null ? 'insufficient' : score < 40 ? 'fragile' : score < 65 ? 'moderate' : 'strong';
  return {
    score,
    coveragePct,
    dimensions,
    classification,
    disclaimer: 'Pontuação educativa baseada exclusivamente nos dados informados. Não é recomendação, previsão, garantia de desempenho nem avaliação de adequação ao seu perfil. Compare períodos, classes e metodologias equivalentes.',
  };
}
