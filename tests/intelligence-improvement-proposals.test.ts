import { describe, expect, it } from 'vitest';
import { buildBenchmarkImprovementDraft } from '../lib/intelligence/improvement-proposals';

const score = (citation: number, coverage: number, overall: number) => ({
  caseId: 'case-1',
  baselineScore: overall,
  candidateScore: overall,
  baselineBreakdown: { citationPrecision: citation, sectionCoverage: coverage, validCitations: 2, invalidCitations: 0 },
  candidateBreakdown: { citationPrecision: citation, sectionCoverage: coverage, validCitations: 2, invalidCitations: 0 },
});

describe('Krypton benchmark improvement diagnostics', () => {
  it('creates a human-review proposal when citation precision regresses', () => {
    const draft = buildBenchmarkImprovementDraft({
      taskId: 'research_citation_compliance_v1',
      scoreRunId: '42',
      scoreArtifactSha256: 'artifact-hash',
      cases: [{
        ...score(1, 1, 1),
        candidateScore: 0.7,
        candidateBreakdown: { citationPrecision: 0.5, sectionCoverage: 1, validCitations: 1, invalidCitations: 1 },
      }],
    });
    expect(draft).not.toBeNull();
    expect(draft?.changeScope).toBe('retrieval');
    expect(draft?.proposedChange.automation).toBe('diagnostic_only_no_automatic_changes');
    expect(draft?.rationale).toContain('Regressões observadas');
  });

  it('does not create a proposal for a fully compliant candidate without regression', () => {
    const draft = buildBenchmarkImprovementDraft({
      taskId: 'research_citation_compliance_v1',
      scoreRunId: '43',
      scoreArtifactSha256: 'artifact-hash',
      cases: [score(1, 1, 1)],
    });
    expect(draft).toBeNull();
  });

  it('creates a prompt proposal when only required-section coverage is incomplete', () => {
    const draft = buildBenchmarkImprovementDraft({
      taskId: 'research_citation_compliance_v1',
      scoreRunId: '44',
      scoreArtifactSha256: 'artifact-hash',
      cases: [{
        ...score(1, 1, 1),
        candidateScore: 0.9,
        candidateBreakdown: { citationPrecision: 1, sectionCoverage: 0.75, validCitations: 2, invalidCitations: 0 },
      }],
    });
    expect(draft?.changeScope).toBe('prompt');
    expect(draft?.proposedChange.recommended_actions).toBeInstanceOf(Array);
  });
});
