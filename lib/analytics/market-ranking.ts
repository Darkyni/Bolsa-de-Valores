export type RankingMetric = 'return' | 'volatility' | 'drawdown' | 'liquidity' | 'fees';

export type RankingCandidate = {
  id: string;
  name: string;
  assetClass: string;
  currency: string;
  benchmark: string | null;
  sourceLicenseApproved: boolean;
  dataAsOf: string;
  retrievedAt: string;
  observations: number;
  coveragePercent: number;
  metrics: Partial<Record<RankingMetric, number>>;
};

export type RankingRule = {
  metric: RankingMetric;
  weight: number;
  direction: 'higher' | 'lower';
};

export type RankingResult = {
  id: string;
  name: string;
  score: number;
  rank: number;
  coveragePercent: number;
  metricsUsed: RankingMetric[];
  exclusions: string[];
};

export type RankingOptions = {
  rules: RankingRule[];
  minimumObservations?: number;
  minimumCoveragePercent?: number;
  maximumAgeDays?: number;
  now?: Date;
};

/**
 * Produces a normalized, explainable score only for comparable candidates.
 * It is a research filter, not a forecast or personalized recommendation.
 */
export function rankComparableCandidates(
  candidates: RankingCandidate[],
  options: RankingOptions,
): { results: RankingResult[]; excluded: Array<{ id: string; reasons: string[] }>; methodology: string[] } {
  const minimumObservations = options.minimumObservations ?? 30;
  const minimumCoveragePercent = options.minimumCoveragePercent ?? 80;
  const maximumAgeDays = options.maximumAgeDays ?? 7;
  const now = options.now ?? new Date();
  if (!options.rules.length || options.rules.some(rule => !Number.isFinite(rule.weight) || rule.weight <= 0)) {
    throw new Error('Informe ao menos uma métrica com peso positivo.');
  }
  const totalWeight = options.rules.reduce((sum, rule) => sum + rule.weight, 0);
  const groupKey = (candidate: RankingCandidate) =>
    [candidate.assetClass, candidate.currency, candidate.benchmark ?? 'sem-benchmark'].join('|');
  const groups = new Map<string, RankingCandidate[]>();
  const excluded: Array<{ id: string; reasons: string[] }> = [];

  for (const candidate of candidates) {
    const reasons: string[] = [];
    const age = (now.getTime() - Date.parse(candidate.dataAsOf)) / 86_400_000;
    if (!candidate.sourceLicenseApproved) reasons.push('Licença da fonte não aprovada para publicação.');
    if (!Number.isFinite(age) || age < 0 || age > maximumAgeDays) reasons.push('Dado fora da janela de atualização permitida.');
    if (!Number.isInteger(candidate.observations) || candidate.observations < minimumObservations) reasons.push('Histórico insuficiente.');
    if (!Number.isFinite(candidate.coveragePercent) || candidate.coveragePercent < minimumCoveragePercent) reasons.push('Cobertura de dados abaixo do mínimo.');
    for (const rule of options.rules) {
      const value = candidate.metrics[rule.metric];
      if (value === undefined || !Number.isFinite(value)) reasons.push(`Métrica ausente ou inválida: ${rule.metric}.`);
    }
    if (reasons.length) {
      excluded.push({ id: candidate.id, reasons });
      continue;
    }
    const group = groups.get(groupKey(candidate)) ?? [];
    group.push(candidate);
    groups.set(groupKey(candidate), group);
  }

  const results: RankingResult[] = [];
  for (const group of groups.values()) {
    if (group.length < 2) {
      for (const candidate of group) excluded.push({ id: candidate.id, reasons: ['Grupo comparável contém menos de dois ativos elegíveis.'] });
      continue;
    }
    const ranges = new Map<RankingMetric, { min: number; max: number }>();
    for (const rule of options.rules) {
      const values = group.map(candidate => candidate.metrics[rule.metric] as number);
      ranges.set(rule.metric, { min: Math.min(...values), max: Math.max(...values) });
    }
    const scored = group.map(candidate => {
      let weightedScore = 0;
      for (const rule of options.rules) {
        const value = candidate.metrics[rule.metric] as number;
        const range = ranges.get(rule.metric)!;
        const normalized = range.max === range.min ? 50 : (value - range.min) / (range.max - range.min) * 100;
        weightedScore += (rule.direction === 'higher' ? normalized : 100 - normalized) * rule.weight;
      }
      return {
        id: candidate.id,
        name: candidate.name,
        score: Number((weightedScore / totalWeight).toFixed(2)),
        rank: 0,
        coveragePercent: candidate.coveragePercent,
        metricsUsed: options.rules.map(rule => rule.metric),
        exclusions: [],
      };
    }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    scored.forEach((item, index) => { item.rank = index + 1; });
    results.push(...scored);
  }

  results.sort((a, b) => a.rank - b.rank || b.score - a.score || a.name.localeCompare(b.name));
  return {
    results,
    excluded,
    methodology: [
      'Comparação restrita a grupos com a mesma classe de ativo, moeda e benchmark declarado.',
      'Normalização min-max dentro de cada grupo; 0 representa o pior valor observado e 100 o melhor.',
      'Pesos informados pelo responsável pela análise e normalizados pela soma dos pesos.',
      'Candidatos sem licença aprovada, histórico, cobertura, atualização ou métricas mínimas são excluídos.',
      'Pontuação descritiva de amostra; não estima retorno futuro nem constitui recomendação personalizada.',
    ],
  };
}
