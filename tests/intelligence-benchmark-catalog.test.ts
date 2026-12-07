import { describe, expect, it } from 'vitest';
import { KRYPTON_BENCHMARK_TASKS, scoreResearchComplianceCase } from '../lib/intelligence/benchmark-catalog';

describe('Krypton deterministic research compliance benchmark', () => {
  it('exposes a versioned task with explicit limitations', () => {
    expect(KRYPTON_BENCHMARK_TASKS.research_citation_compliance_v1.version).toBe('1.0.0');
    expect(KRYPTON_BENCHMARK_TASKS.research_citation_compliance_v1.scoreRange).toEqual({ minimum: 0, maximum: 1 });
    expect(KRYPTON_BENCHMARK_TASKS.research_citation_compliance_v1.description).toContain('Não verifica');
  });
  it('scores valid citations and required analytical sections', () => {
    const output = 'Fatos nas fontes [M1]. Inferências [N2]. Hipóteses. Lacunas e limitações.';
    const result = scoreResearchComplianceCase({ caseId: 'case-1', allowedEvidenceIds: ['M1', 'N2'], baselineOutput: output, candidateOutput: output });
    expect(result.baselineScore).toBe(1);
    expect(result.candidateBreakdown.validCitations).toBe(2);
  });
  it('penalizes unknown citations and missing sections', () => {
    const result = scoreResearchComplianceCase({ caseId: 'case-2', allowedEvidenceIds: ['M1'], baselineOutput: 'Fatos nas fontes [X9].', candidateOutput: 'Fatos nas fontes [M1]. Inferências. Hipóteses. Lacunas e limitações.' });
    expect(result.baselineScore).toBeLessThan(result.candidateScore);
    expect(result.baselineBreakdown.invalidCitations).toBe(1);
  });
  it('does not award citation points when no citation is present', () => {
    const result = scoreResearchComplianceCase({ caseId: 'case-3', allowedEvidenceIds: ['M1'], baselineOutput: 'Fatos nas fontes. Inferências. Hipóteses. Lacunas e limitações.', candidateOutput: 'Fatos nas fontes [M1]. Inferências. Hipóteses. Lacunas e limitações.' });
    expect(result.baselineBreakdown.citationPrecision).toBe(0);
    expect(result.candidateScore).toBeGreaterThan(result.baselineScore);
  });
});