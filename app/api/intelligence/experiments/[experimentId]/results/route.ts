import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { evaluatePairedBenchmark } from '@/lib/intelligence/evaluation';
import { hashBenchmarkObservations, hashDatasetManifest, normalizeBenchmarkObservations, verifyBenchmarkScoreArtifact } from '@/lib/intelligence/benchmark-artifacts';
import { buildBenchmarkImprovementDraft, type BenchmarkCaseScore } from '@/lib/intelligence/improvement-proposals';

export const dynamic = 'force-dynamic';

type Observation = { caseId: string; baselineScore: number; candidateScore: number };

export async function POST(req: NextRequest, context: { params: Promise<{ experimentId: string }> }) {
  const db = await createSupabaseServerClient();
  if (!db) return NextResponse.json({ message: 'Banco não configurado.' }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ message: 'Autenticação necessária.' }, { status: 401 });
  const { experimentId } = await context.params;
  const body = await req.json().catch(() => null) as { observations?: unknown; workspaceId?: unknown; evaluatorVersion?: unknown; scoreRunId?: unknown } | null;
  const workspaceId = typeof body?.workspaceId === 'string' ? body.workspaceId : '';
  const evaluatorVersion = typeof body?.evaluatorVersion === 'string' ? body.evaluatorVersion.trim().slice(0, 80) : 'paired-evaluator-v1';
  const scoreRunId = typeof body?.scoreRunId === 'number' || typeof body?.scoreRunId === 'string' ? String(body.scoreRunId) : '';
  if (!workspaceId || !Array.isArray(body?.observations) || body.observations.length > 500) {
    return NextResponse.json({ message: 'Informe workspace e até 500 observações pareadas.' }, { status: 400 });
  }
  const { data: experiment, error } = await db.from('krypton_ai_experiments')
    .select('id,workspace_id,owner_user_id,hypothesis_id,name,experiment_type,protocol,dataset_manifest,status')
    .eq('id', experimentId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).maybeSingle();
  if (error) return NextResponse.json({ message: 'Falha ao consultar experimento.' }, { status: 500 });
  if (!experiment || experiment.status !== 'planned' || experiment.experiment_type !== 'benchmark') {
    return NextResponse.json({ message: 'Este experimento não está planejado ou não é um benchmark pareado.' }, { status: 409 });
  }
  const observations = body.observations.filter((item): item is Observation => {
    if (!item || typeof item !== 'object') return false;
    const value = item as Record<string, unknown>;
    return typeof value.caseId === 'string' && typeof value.baselineScore === 'number' && typeof value.candidateScore === 'number';
  });
  if (observations.length !== body.observations.length) return NextResponse.json({ message: 'Formato inválido nas observações.' }, { status: 400 });
  const protocol = experiment.protocol as { metric?: { name?: string }; minimum_sample_size?: number; baseline?: { version?: string }; candidate?: { version?: string }; dataset_manifest_sha256?: string };
  const datasetManifest = Array.isArray(experiment.dataset_manifest)
    ? experiment.dataset_manifest as Array<{ name: string; version: string; reference: string }>
    : [];
  const currentManifestHash = hashDatasetManifest(datasetManifest);
  if (!protocol.dataset_manifest_sha256 || currentManifestHash !== protocol.dataset_manifest_sha256) {
    return NextResponse.json({ message: 'O manifesto do dataset foi alterado após o pré-registro. A avaliação foi bloqueada.' }, { status: 409 });
  }
  const normalizedObservations = normalizeBenchmarkObservations(observations);
  if (normalizedObservations.length !== observations.length) return NextResponse.json({ message: 'Há IDs duplicados ou notas fora do intervalo de 0 a 1.' }, { status: 400 });
  const taskId = 'research_citation_compliance_v1';
  let verifiedScoreRunId: string | null = null;
  let verifiedScoreDetails: BenchmarkCaseScore[] = [];
  let verifiedScoreArtifactSha256: string | null = null;
  if (protocol.metric?.name === taskId) {
    if (!scoreRunId || !/^\d+$/.test(scoreRunId)) return NextResponse.json({ message: 'Execute e informe o artefato de pontuação antes de avaliar o benchmark.' }, { status: 400 });
    const { data: scoreRun, error: scoreRunError } = await db.from('krypton_ai_audit_events')
      .select('id,details').eq('id', scoreRunId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id)
      .eq('entity_type', 'experiment').eq('entity_id', experimentId).eq('event_type', 'experiment.benchmark_scored').maybeSingle();
    if (scoreRunError) return NextResponse.json({ message: 'Falha ao verificar o artefato de pontuação.' }, { status: 500 });
    const details = scoreRun?.details as { task_id?: string; dataset_manifest_sha256?: string; observations_sha256?: string; observations?: Observation[]; score_details?: BenchmarkCaseScore[] } | undefined;
    if (!scoreRun || !details || !verifyBenchmarkScoreArtifact(details, { taskId, datasetManifestSha256: currentManifestHash, observations: normalizedObservations })) {
      return NextResponse.json({ message: 'As observações não correspondem ao artefato de pontuação registrado. Gere novamente e envie sem alterações.' }, { status: 409 });
    }
    verifiedScoreRunId = scoreRunId;
    verifiedScoreDetails = Array.isArray(details.score_details) ? details.score_details as BenchmarkCaseScore[] : [];
    verifiedScoreArtifactSha256 = details.observations_sha256 || null;
  }
  const evaluation = evaluatePairedBenchmark(normalizedObservations, { minimumSampleSize: protocol.minimum_sample_size ?? 30 });
  if (evaluation.sampleSize < (protocol.minimum_sample_size ?? 30)) return NextResponse.json({ message: `Amostra insuficiente: envie pelo menos ${protocol.minimum_sample_size ?? 30} observações válidas e distintas. Nenhum resultado foi gravado.` }, { status: 422 });

  const now = new Date().toISOString();
  const { data: claimed, error: claimError } = await db.from('krypton_ai_experiments')
    .update({ status: 'running', started_at: now, updated_at: now })
    .eq('id', experimentId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).eq('status', 'planned')
    .select('id').maybeSingle();
  if (claimError) return NextResponse.json({ message: 'Falha ao reservar o experimento para avaliação.' }, { status: 500 });
  if (!claimed) return NextResponse.json({ message: 'Este experimento já foi enviado para avaliação.' }, { status: 409 });

  const passed = evaluation.decision === 'candidate_better';
  const findings = {
    decision: evaluation.decision,
    mean_baseline: evaluation.meanBaseline,
    mean_candidate: evaluation.meanCandidate,
    mean_improvement: evaluation.meanImprovement,
    improvement_standard_error: evaluation.improvementStandardError,
    confidence_interval_95: evaluation.confidenceInterval95,
    confidence_interval_method: evaluation.confidenceIntervalMethod,
    confidence_critical_value_95: evaluation.confidenceCriticalValue95,
    candidate_win_rate: evaluation.candidateWinRate,
    baseline_version: protocol.baseline?.version ?? null,
    candidate_version: protocol.candidate?.version ?? null,
    limitations: evaluation.limitations,
    submitted_observations: normalizedObservations.length,
    dataset_manifest_sha256: currentManifestHash,
    observations_sha256: hashBenchmarkObservations(normalizedObservations),
    score_run_id: verifiedScoreRunId,
    artifact_integrity: 'sha256_canonical_json_v1',
    observations: normalizedObservations,
  };
  let proposalDraft: ReturnType<typeof buildBenchmarkImprovementDraft> = null;
  if (verifiedScoreRunId && verifiedScoreArtifactSha256) {
    proposalDraft = buildBenchmarkImprovementDraft({
      taskId, scoreRunId: verifiedScoreRunId, scoreArtifactSha256: verifiedScoreArtifactSha256, cases: verifiedScoreDetails,
    });
  }

  const evaluationPayload = {
    metric_value: evaluation.meanCandidate,
    baseline_value: evaluation.meanBaseline,
    sample_size: evaluation.sampleSize,
    passed,
    decision: evaluation.decision,
    findings,
    limitations: evaluation.limitations,
  };
  const proposalPayload = proposalDraft ? {
    title: proposalDraft.title,
    rationale: proposalDraft.rationale,
    change_scope: proposalDraft.changeScope,
    proposed_change: proposalDraft.proposedChange,
    expected_benefit: proposalDraft.expectedBenefit,
    risk_assessment: proposalDraft.riskAssessment,
  } : null;

  const { data: finalized, error: finalizeError } = await db.rpc('krypton_finalize_benchmark_evaluation', {
    p_experiment_id: experimentId,
    p_workspace_id: workspaceId,
    p_owner_user_id: user.id,
    p_evaluator_version: evaluatorVersion,
    p_metric_name: protocol.metric?.name || 'unspecified',
    p_evaluation: evaluationPayload,
    p_proposal: proposalPayload,
    p_score_run_id: verifiedScoreRunId,
  });

  if (finalizeError || !finalized?.evaluation) {
    await db.from('krypton_ai_experiments').update({ status: 'planned', started_at: null, updated_at: new Date().toISOString() })
      .eq('id', experimentId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).eq('status', 'running');
    return NextResponse.json({ message: 'A transação de finalização falhou; nenhuma avaliação parcial foi mantida.' }, { status: 500 });
  }

  const saved = finalized.evaluation;
  const improvementProposal = finalized.improvement_proposal ?? null;
  const proposalWarning = null;
  return NextResponse.json({ evaluation: saved, improvementProposal, proposalWarning }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
}
