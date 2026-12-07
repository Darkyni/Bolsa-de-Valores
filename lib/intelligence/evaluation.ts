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
  confidenceCriticalValue95: number;
  confidenceIntervalMethod: 'student_t_95_paired';
  confidenceInterval95: { lower: number; upper: number };
  candidateWinRate: number;
  decision: 'candidate_better' | 'baseline_better' | 'inconclusive' | 'insufficient_data';
  limitations: string[];
};

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
const NORMAL_975 = 1.959963984540054;

// Two-sided 95% Student-t critical values for 1–30 degrees of freedom.
const STUDENT_T_975 = [
  0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262,
  2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101, 2.093,
  2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048, 2.045,
  2.042,
] as const;

function studentT975CriticalValue(degreesOfFreedom: number): number {
  const df = Math.max(1, Math.floor(degreesOfFreedom));
  if (df <= 30) return STUDENT_T_975[df];

  // Cornish–Fisher expansion around the normal quantile; error decreases with df.
  const z = NORMAL_975;
  const z2 = z * z;
  const z3 = z2 * z;
  const z5 = z3 * z2;
  const z7 = z5 * z2;
  const inverseDf = 1 / df;
  const inverseDf2 = inverseDf * inverseDf;
  const inverseDf3 = inverseDf2 * inverseDf;
  return z
    + ((z3 + z) / 4) * inverseDf
    + ((5 * z5 + 16 * z3 + 3 * z) / 96) * inverseDf2
    + ((3 * z7 + 19 * z5 + 17 * z3 - 15 * z) / 384) * inverseDf3;
}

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
  const confidenceCriticalValue95 = studentT975CriticalValue(sampleSize - 1);
  const margin = confidenceCriticalValue95 * improvementStandardError;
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
    'O intervalo de 95% usa a distribuição t de Student para diferenças pareadas; a inferência pressupõe casos independentes e uma amostra representativa.',
    'A métrica deve ser definida antes do experimento; esta função não detecta vazamento de dados nem viés de seleção.',
    'Mesmo quando o candidato supera o baseline, a promoção exige revisão humana e testes de regressão adicionais.',
  ];
  if (sampleSize > 31) limitations.push('Para mais de 30 graus de liberdade, o valor crítico t é aproximado pela expansão de Cornish–Fisher.');
  if (!enoughData) limitations.push(`Amostra insuficiente: são necessários pelo menos ${minimumSampleSize} casos válidos.`);

  return {
    sampleSize,
    meanBaseline,
    meanCandidate,
    meanImprovement,
    improvementStandardError,
    confidenceCriticalValue95,
    confidenceIntervalMethod: 'student_t_95_paired',
    confidenceInterval95,
    candidateWinRate,
    decision,
    limitations,
  };
}
