import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hashBenchmarkObservations, hashDatasetManifest } from '@/lib/intelligence/benchmark-artifacts';
import { KRYPTON_BENCHMARK_TASKS, scoreResearchComplianceCase, type ResearchComplianceCase } from '@/lib/intelligence/benchmark-catalog';

export const dynamic = 'force-dynamic';
const TASK_ID = 'research_citation_compliance_v1';

export async function POST(req: NextRequest, context: { params: Promise<{ experimentId: string }> }) {
  const db = await createSupabaseServerClient();
  if (!db) return NextResponse.json({ message: 'Banco não configurado.' }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ message: 'Autenticação necessária.' }, { status: 401 });
  const { experimentId } = await context.params;
  const body = await req.json().catch(() => null) as { workspaceId?: unknown; taskId?: unknown; cases?: unknown } | null;
  if (body && JSON.stringify(body).length > 1_000_000) return NextResponse.json({ message: 'O lote excede o limite de 1 MB.' }, { status: 413 });
  const workspaceId = typeof body?.workspaceId === 'string' ? body.workspaceId : '';
  if (!workspaceId || body?.taskId !== TASK_ID || !Array.isArray(body?.cases) || body.cases.length < 1 || body.cases.length > 100) {
    return NextResponse.json({ message: 'Informe workspace, tarefa suportada e de 1 a 100 casos.' }, { status: 400 });
  }
  const { data: experiment, error } = await db.from('krypton_ai_experiments')
    .select('id,workspace_id,owner_user_id,experiment_type,protocol,dataset_manifest,status')
    .eq('id', experimentId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).maybeSingle();
  if (error) return NextResponse.json({ message: 'Falha ao consultar experimento.' }, { status: 500 });
  if (!experiment || experiment.status !== 'planned' || experiment.experiment_type !== 'benchmark') {
    return NextResponse.json({ message: 'O experimento precisa estar planejado e ser do tipo benchmark.' }, { status: 409 });
  }
  const protocol = experiment.protocol as { dataset_manifest_sha256?: string; metric?: { name?: string } };
  if (protocol.metric?.name !== TASK_ID) return NextResponse.json({ message: 'A métrica pré-registrada não corresponde à tarefa tipada.' }, { status: 409 });
  const manifest = Array.isArray(experiment.dataset_manifest) ? experiment.dataset_manifest as Array<{ name: string; version: string; reference: string }> : [];
  const manifestHash = hashDatasetManifest(manifest);
  if (!protocol.dataset_manifest_sha256 || protocol.dataset_manifest_sha256 !== manifestHash) {
    return NextResponse.json({ message: 'O manifesto do dataset diverge do pré-registro.' }, { status: 409 });
  }
  const cases: ResearchComplianceCase[] = [];
  const seen = new Set<string>();
  for (const raw of body.cases) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return NextResponse.json({ message: 'Formato inválido em um caso.' }, { status: 400 });
    const item = raw as Record<string, unknown>;
    if (typeof item.caseId !== 'string' || typeof item.baselineOutput !== 'string' || typeof item.candidateOutput !== 'string' ||
        !Array.isArray(item.allowedEvidenceIds) || item.allowedEvidenceIds.length > 50 ||
        !item.allowedEvidenceIds.every(id => typeof id === 'string' && /^[MN]\d{1,6}$/.test(id)) ||
        item.baselineOutput.length > 20000 || item.candidateOutput.length > 20000) {
      return NextResponse.json({ message: 'Caso inválido: verifique ID, evidências permitidas e limite de 20 mil caracteres por resposta.' }, { status: 400 });
    }
    const caseId = item.caseId.trim();
    if (!caseId || caseId.length > 160 || seen.has(caseId)) return NextResponse.json({ message: 'IDs de caso devem ser únicos e ter até 160 caracteres.' }, { status: 400 });
    seen.add(caseId);
    cases.push({ caseId, allowedEvidenceIds: item.allowedEvidenceIds as string[], baselineOutput: item.baselineOutput, candidateOutput: item.candidateOutput });
  }
  const scored = cases.map(scoreResearchComplianceCase);
  const observations = scored.map(({ caseId, baselineScore, candidateScore }) => ({ caseId, baselineScore, candidateScore }));
  const observationsSha256 = hashBenchmarkObservations(observations);
  const { data: audit, error: auditError } = await db.from('krypton_ai_audit_events').insert({
    workspace_id: workspaceId, owner_user_id: user.id, actor_user_id: user.id,
    event_type: 'experiment.benchmark_scored', entity_type: 'experiment', entity_id: experimentId,
    details: {
      task_id: TASK_ID, task_version: KRYPTON_BENCHMARK_TASKS[TASK_ID].version,
      dataset_manifest_sha256: manifestHash, observations_sha256: observationsSha256,
      sample_size: observations.length, observations, score_details: scored,
      artifact_integrity: 'sha256_canonical_json_v1',
    },
  }).select('id,created_at').single();
  if (auditError || !audit) return NextResponse.json({ message: 'Não foi possível registrar o artefato de pontuação no histórico de auditoria.' }, { status: 500 });
  return NextResponse.json({
    task: KRYPTON_BENCHMARK_TASKS[TASK_ID], experimentId, scoreRunId: audit.id,
    datasetManifestSha256: manifestHash, observationsSha256,
    sampleSize: observations.length, observations, scoreDetails: scored,
    nextStep: 'Revise o artefato registrado e envie exatamente estas observações para /results. São necessários pelo menos 30 casos distintos.',
    limitations: [
      'Este avaliador mede apenas conformidade estrutural e precisão de identificadores de citação permitidos.',
      'Não determina se as afirmações são verdadeiras, relevantes ou semanticamente sustentadas pela fonte.',
      'Não chama modelos, não acessa a internet e não executa código fornecido pelo usuário.',
    ],
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
