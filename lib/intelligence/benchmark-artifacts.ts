import { createHash } from 'node:crypto';

export type BenchmarkDatasetReference = { name: string; version: string; reference: string };
export type BenchmarkObservation = { caseId: string; baselineScore: number; candidateScore: number };

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function sha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function normalizeDatasetManifest(items: BenchmarkDatasetReference[]): BenchmarkDatasetReference[] {
  return items.map((item) => ({
    name: item.name.trim(),
    version: item.version.trim(),
    reference: item.reference.trim(),
  })).sort((a, b) =>
    compareText(a.name, b.name) || compareText(a.version, b.version) || compareText(a.reference, b.reference),
  );
}

export function normalizeBenchmarkObservations(items: BenchmarkObservation[]): BenchmarkObservation[] {
  const seen = new Set<string>();
  return items.flatMap((item) => {
    const caseId = item.caseId.trim();
    if (!caseId || caseId.length > 160 || seen.has(caseId)) return [];
    if (!Number.isFinite(item.baselineScore) || !Number.isFinite(item.candidateScore)) return [];
    if (item.baselineScore < 0 || item.baselineScore > 1 || item.candidateScore < 0 || item.candidateScore > 1) return [];
    seen.add(caseId);
    return [{ caseId, baselineScore: item.baselineScore, candidateScore: item.candidateScore }];
  }).sort((a, b) => compareText(a.caseId, b.caseId));
}

export function hashDatasetManifest(items: BenchmarkDatasetReference[]): string {
  return sha256(JSON.stringify(normalizeDatasetManifest(items)));
}

export function hashBenchmarkObservations(items: BenchmarkObservation[]): string {
  return sha256(JSON.stringify(normalizeBenchmarkObservations(items)));
}

export type BenchmarkScoreArtifact = {
  task_id?: string;
  dataset_manifest_sha256?: string;
  observations_sha256?: string;
  observations?: BenchmarkObservation[];
};

export function verifyBenchmarkScoreArtifact(
  artifact: BenchmarkScoreArtifact,
  expected: { taskId: string; datasetManifestSha256: string; observations: BenchmarkObservation[] },
): boolean {
  const expectedHash = hashBenchmarkObservations(expected.observations);
  return artifact.task_id === expected.taskId
    && artifact.dataset_manifest_sha256 === expected.datasetManifestSha256
    && artifact.observations_sha256 === expectedHash
    && artifact.observations_sha256 === hashBenchmarkObservations(artifact.observations || []);
}
