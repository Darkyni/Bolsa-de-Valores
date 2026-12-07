import { describe, expect, it } from 'vitest';
import {
  hashBenchmarkObservations,
  hashDatasetManifest,
  normalizeBenchmarkObservations,
  verifyBenchmarkScoreArtifact,
} from '../lib/intelligence/benchmark-artifacts';

describe('Krypton benchmark artifact integrity', () => {
  it('hashes dataset manifests independent of entry order and whitespace', () => {
    const first = [
      { name: 'Research set', version: 'v1', reference: 'https://example.org/data' },
      { name: 'Safety set', version: 'v2', reference: 'https://example.org/safety' },
    ];
    const reordered = [...first].reverse().map((item) => ({ ...item, name: ` ${item.name} ` }));
    expect(hashDatasetManifest(first)).toBe(hashDatasetManifest(reordered));
  });

  it('normalizes observations, removes duplicate and invalid cases, and sorts by case ID', () => {
    const normalized = normalizeBenchmarkObservations([
      { caseId: ' b ', baselineScore: 0.4, candidateScore: 0.6 },
      { caseId: 'a', baselineScore: 0.5, candidateScore: 0.7 },
      { caseId: 'a', baselineScore: 0.5, candidateScore: 0.9 },
      { caseId: 'invalid', baselineScore: 1.1, candidateScore: 0.2 },
    ]);
    expect(normalized).toEqual([
      { caseId: 'a', baselineScore: 0.5, candidateScore: 0.7 },
      { caseId: 'b', baselineScore: 0.4, candidateScore: 0.6 },
    ]);
  });

  it('produces the same observation hash regardless of input order', () => {
    const rows = [
      { caseId: 'case-2', baselineScore: 0.4, candidateScore: 0.5 },
      { caseId: 'case-1', baselineScore: 0.7, candidateScore: 0.8 },
    ];
    expect(hashBenchmarkObservations(rows)).toBe(hashBenchmarkObservations([...rows].reverse()));
  });

  it('verifies score runs against the preregistered dataset and exact observations', () => {
    const observations = [{ caseId: 'case-1', baselineScore: 0.7, candidateScore: 0.8 }];
    const artifact = {
      task_id: 'research_citation_compliance_v1',
      dataset_manifest_sha256: 'manifest-hash',
      observations_sha256: hashBenchmarkObservations(observations),
      observations,
    };
    expect(verifyBenchmarkScoreArtifact(artifact, { taskId: 'research_citation_compliance_v1', datasetManifestSha256: 'manifest-hash', observations })).toBe(true);
    expect(verifyBenchmarkScoreArtifact(artifact, { taskId: 'research_citation_compliance_v1', datasetManifestSha256: 'other-manifest', observations })).toBe(false);
    expect(verifyBenchmarkScoreArtifact(artifact, { taskId: 'research_citation_compliance_v1', datasetManifestSha256: 'manifest-hash', observations: [{ ...observations[0], candidateScore: 0.9 }] })).toBe(false);
  });

  it('changes the artifact hash when a score changes', () => {
    const original = [{ caseId: 'case-1', baselineScore: 0.7, candidateScore: 0.8 }];
    const altered = [{ caseId: 'case-1', baselineScore: 0.7, candidateScore: 0.9 }];
    expect(hashBenchmarkObservations(original)).not.toBe(hashBenchmarkObservations(altered));
  });
});
