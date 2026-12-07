export type EvaluationObservation = {
  caseId: string;
  baselineScore: number;
  candidateScore: number;
};

export type PairedEvaluation = {
  sampleSize: number;
  meanBaseline: number;
  meanCandidate: number;
  meanImprovement: number;
  improvementStandardError: number;
  confidenceInterval95: { lower: number; upper: number };
  candidateWinRate: number;
  decision: 'candidate_better' | 'baseline_better' | 'inconclusive' | 'insufficient_data';
  limitations: string[];
};

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function evaluatePairedBenchmark(
  observations: EvaluationObservation[],
  options: { minimumSampleSize?: number; minimumImprovement?: number; regressionTolerance?: number } = {},
): PairedEvaluation {
  const minimumSampleSize = Math.max(2, Math.floor(options.minimumSampleSize ?? 30));
  const minimumImprovement = Math.max(0, options.minimumImprovement ?? 0.01);
  const regressionTolerance = Math.max(0, options.regressionTolerance ?? 0.01);
  const ids = new Set<string>();
  const valid: EvaluationObservation[] = [];

  for (const observation of observations) {
    if (!observation.caseId.trim() || ids.has(observation.caseId)) continue;
    if (!Number.isFinite(observation.baselineScore) || !Number.isFinite(observation.candidateScore)) continue;
    if (observation.baselineScore < 0 || observation.baselineScore > 1 || observation.candidateScore < 0 || observation.candidateScore > 1) continue;
    ids.add(observation.caseId);
    valid.push(observation);
  }

  const baseline = valid.map((item) => item.baselineScore);
  const candidate = valid.map((item) => item.candidateScore);
  const differences = valid.map((item) => item.candidateScore - item.baselineScore);
  const sampleSize = valid.length;
  const meanBaseline = sampleSize ? mean(baseline) : 0;
  const meanCandidate = sampleSize ? mean(candidate) : 0;
  const meanImprovement = sampleSize ? mean(differences) : 0;
  const variance = sampleSize > 1
    ? differences.reduce((sum, value) => sum + (value - meanImprovement) ** 2, 0) / (sampleSize - 1)
    : 0;
  const improvementStandardError = sampleSize > 1 ? Math.sqrt(variance / sampleSize) : 0;
  const margin = 1.96 * improvementStandardError;
  const confidenceInterval95 = { lower: meanImprovement - margin, upper: meanImprovement + margin };
  const candidateWinRate = sampleSize ? differences.filter((value) => value > 0).length / sampleSize : 0;
  const enoughData = sampleSize >= minimumSampleSize;

  let decision: PairedEvaluation['decision'] = 'insufficient_data';
  if (enoughData) {
    if (confidenceInterval95.lower > minimumImprovement) decision = 'candidate_better';
    else if (confidenceInterval95.upper < -regressionTolerance) decision = 'baseline_better';
    else decision = 'inconclusive';
  }

  const limitations = [
    'Comparação pareada: cada caso precisa representar a mesma tarefa para baseline e candidato.',
    'O intervalo de 95% usa aproximação normal e pressupõe amostras independentes entre casos.',
    'A métrica deve ser definida antes do experimento; esta função não detecta vazamento de dados nem viés de seleção.',
    'Mesmo quando o candidato supera o baseline, a promoção exige revisão humana e testes de regressão adicionais.',
  ];
  if (!enoughData) limitations.push(`Amostra insuficiente: são necessários pelo menos ${minimumSampleSize} casos válidos.`);

  return {
    sampleSize,
    meanBaseline,
    meanCandidate,
    meanImprovement,
    improvementStandardError,
    confidenceInterval95,
    candidateWinRate,
    decision,
    limitations,
  };
}
