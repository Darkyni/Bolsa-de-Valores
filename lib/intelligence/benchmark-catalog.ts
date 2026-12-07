export const KRYPTON_BENCHMARK_TASKS = {
  research_citation_compliance_v1: {
    id: 'research_citation_compliance_v1',
    version: '1.0.0',
    title: 'Conformidade de citações e estrutura de pesquisa',
    description: 'Avalia presença de citações permitidas e das seções analíticas exigidas. Não verifica se uma afirmação é verdadeira.',
    requiredSections: ['Fatos nas fontes', 'Inferências', 'Hipóteses', 'Lacunas e limitações'],
    scoreRange: { minimum: 0, maximum: 1 },
    weights: { citationPrecision: 0.6, sectionCoverage: 0.4 },
  },
} as const;

export type ResearchComplianceCase = { caseId: string; allowedEvidenceIds: string[]; baselineOutput: string; candidateOutput: string };
export type ScoredObservation = { caseId: string; baselineScore: number; candidateScore: number; baselineBreakdown: { citationPrecision: number; sectionCoverage: number; validCitations: number; invalidCitations: number }; candidateBreakdown: { citationPrecision: number; sectionCoverage: number; validCitations: number; invalidCitations: number } };

function scoreOutput(output: string, allowedEvidenceIds: Set<string>) {
  const citations = Array.from(output.matchAll(/\[([A-Z]\d+)\]/g), match => match[1]);
  const validCitations = citations.filter(id => allowedEvidenceIds.has(id)).length;
  const invalidCitations = citations.length - validCitations;
  const citationPrecision = citations.length ? validCitations / citations.length : 0;
  const sections = ['Fatos nas fontes', 'Inferências', 'Hipóteses', 'Lacunas e limitações'];
  const normalized = output.normalize('NFKD').toLocaleLowerCase('pt-BR');
  const sectionCoverage = sections.filter(section => normalized.includes(section.normalize('NFKD').toLocaleLowerCase('pt-BR'))).length / sections.length;
  return { score: Number((0.6 * citationPrecision + 0.4 * sectionCoverage).toFixed(6)), breakdown: { citationPrecision, sectionCoverage, validCitations, invalidCitations } };
}

export function scoreResearchComplianceCase(input: ResearchComplianceCase): ScoredObservation {
  const allowed = new Set(input.allowedEvidenceIds);
  const baseline = scoreOutput(input.baselineOutput, allowed);
  const candidate = scoreOutput(input.candidateOutput, allowed);
  return { caseId: input.caseId, baselineScore: baseline.score, candidateScore: candidate.score, baselineBreakdown: baseline.breakdown, candidateBreakdown: candidate.breakdown };
}