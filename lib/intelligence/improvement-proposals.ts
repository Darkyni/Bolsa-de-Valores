export type BenchmarkBreakdown = {
  citationPrecision: number;
  sectionCoverage: number;
  validCitations: number;
  invalidCitations: number;
};

export type BenchmarkCaseScore = {
  caseId: string;
  baselineScore: number;
  candidateScore: number;
  baselineBreakdown: BenchmarkBreakdown;
  candidateBreakdown: BenchmarkBreakdown;
};

export type BenchmarkImprovementDraft = {
  title: string;
  rationale: string;
  changeScope: 'prompt' | 'retrieval' | 'evaluation';
  expectedBenefit: string;
  riskAssessment: string;
  proposedChange: Record<string, unknown>;
};

function mean(values: number[]): number {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0;
}

export function buildBenchmarkImprovementDraft(input: {
  taskId: string;
  scoreRunId: string;
  scoreArtifactSha256: string;
  cases: BenchmarkCaseScore[];
}): BenchmarkImprovementDraft | null {
  if (!input.cases.length) return null;
  const baselineCitation = mean(input.cases.map(item => item.baselineBreakdown.citationPrecision));
  const candidateCitation = mean(input.cases.map(item => item.candidateBreakdown.citationPrecision));
  const baselineCoverage = mean(input.cases.map(item => item.baselineBreakdown.sectionCoverage));
  const candidateCoverage = mean(input.cases.map(item => item.candidateBreakdown.sectionCoverage));
  const baselineOverall = mean(input.cases.map(item => item.baselineScore));
  const candidateOverall = mean(input.cases.map(item => item.candidateScore));
  const regressions: string[] = [];
  const actions: string[] = [];
  if (candidateCitation + 0.000001 < baselineCitation) regressions.push('precisão de citações');
  if (candidateCoverage + 0.000001 < baselineCoverage) regressions.push('cobertura das seções');
  if (candidateCitation < 0.999999) actions.push('Revisar a recuperação e a vinculação entre evidências e afirmações; investigar identificadores ausentes ou não permitidos.');
  if (candidateCoverage < 0.999999) actions.push('Reforçar o formato de resposta para incluir explicitamente fatos nas fontes, inferências, hipóteses e lacunas/limitações.');
  if (candidateOverall + 0.000001 < baselineOverall) actions.push('Executar análise de regressão por caso antes de aceitar qualquer alteração.');
  if (!actions.length && !regressions.length) return null;

  const scope = candidateCitation < candidateCoverage ? 'retrieval' : candidateCoverage < 0.999999 ? 'prompt' : 'evaluation';
  const regressionText = regressions.length ? 'Regressões observadas: ' + regressions.join(', ') + '.' : 'Há lacunas de conformidade no resultado candidato.';
  return {
    title: regressions.length ? 'Investigar regressão no benchmark de pesquisa' : 'Melhorar conformidade estrutural da pesquisa',
    rationale: regressionText + ' Em ' + input.cases.length + ' casos, a média geral foi ' + candidateOverall.toFixed(4) +
      ' contra ' + baselineOverall.toFixed(4) + ' no baseline; precisão de citações ' + candidateCitation.toFixed(4) +
      ' (baseline ' + baselineCitation.toFixed(4) + ') e cobertura estrutural ' + candidateCoverage.toFixed(4) +
      ' (baseline ' + baselineCoverage.toFixed(4) + ').',
    changeScope: scope,
    expectedBenefit: 'Melhorar a métrica estrutural identificada, sujeito a novo benchmark independente; não implica maior veracidade factual.',
    riskAssessment: 'A otimização pode melhorar a pontuação estrutural sem melhorar a qualidade semântica ou factual. Exigir revisão humana, conjunto de validação separado e verificação de regressões antes de aprovar.',
    proposedChange: {
      kind: 'benchmark_diagnostic',
      task_id: input.taskId,
      score_run_id: input.scoreRunId,
      score_artifact_sha256: input.scoreArtifactSha256,
      sample_size: input.cases.length,
      metrics: {
        baseline_overall: Number(baselineOverall.toFixed(6)),
        candidate_overall: Number(candidateOverall.toFixed(6)),
        baseline_citation_precision: Number(baselineCitation.toFixed(6)),
        candidate_citation_precision: Number(candidateCitation.toFixed(6)),
        baseline_section_coverage: Number(baselineCoverage.toFixed(6)),
        candidate_section_coverage: Number(candidateCoverage.toFixed(6)),
      },
      regressions,
      recommended_actions: actions,
      automation: 'diagnostic_only_no_automatic_changes',
    },
  };
}
