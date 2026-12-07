import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { hashDatasetManifest } from '@/lib/intelligence/benchmark-artifacts';

export const dynamic = 'force-dynamic';

const TYPES = ['benchmark', 'backtest', 'simulation', 'ab_test', 'retrieval_eval', 'model_eval', 'other'] as const;

export async function POST(req: NextRequest) {
  const db = await createSupabaseServerClient();
  if (!db) return NextResponse.json({ message: 'Banco não configurado.' }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ message: 'Autenticação necessária.' }, { status: 401 });

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  const workspaceId = typeof body?.workspaceId === 'string' ? body.workspaceId : '';
  const hypothesisId = typeof body?.hypothesisId === 'string' ? body.hypothesisId : '';
  const name = typeof body?.name === 'string' ? body.name.trim().slice(0, 180) : '';
  const experimentType = typeof body?.experimentType === 'string' ? body.experimentType : '';
  const metricName = typeof body?.metricName === 'string' ? body.metricName.trim().slice(0, 120) : '';
  const baselineVersion = typeof body?.baselineVersion === 'string' ? body.baselineVersion.trim().slice(0, 120) : '';
  const candidateVersion = typeof body?.candidateVersion === 'string' ? body.candidateVersion.trim().slice(0, 120) : '';
  const rawManifest = Array.isArray(body?.datasetManifest) ? body.datasetManifest.slice(0, 20) : [];
  const datasetManifest = rawManifest.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const value = item as Record<string, unknown>;
    if (typeof value.name !== 'string' || typeof value.version !== 'string' || typeof value.reference !== 'string') return [];
    const name = value.name.trim().slice(0, 160);
    const version = value.version.trim().slice(0, 80);
    const reference = value.reference.trim().slice(0, 500);
    return name && version && reference ? [{ name, version, reference }] : [];
  });
  const approved = body?.humanApproved === true;
  if (!workspaceId || !hypothesisId || name.length < 4 || !TYPES.includes(experimentType as typeof TYPES[number]) || !metricName || !baselineVersion || !candidateVersion || baselineVersion === candidateVersion || !datasetManifest.length || datasetManifest.length !== rawManifest.length || !approved) {
    return NextResponse.json({ message: 'Informe hipótese, nome, tipo, métrica, versões, dataset e confirme a aprovação humana.' }, { status: 400 });
  }
  const { data: hypothesis, error: hypothesisError } = await db.from('krypton_ai_hypotheses')
    .select('id,status,statement,workspace_id,owner_user_id')
    .eq('id', hypothesisId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).maybeSingle();
  if (hypothesisError) return NextResponse.json({ message: 'Falha ao validar hipótese.' }, { status: 500 });
  if (!hypothesis || hypothesis.status !== 'proposed') return NextResponse.json({ message: 'Somente hipóteses propostas podem ser aprovadas para teste.' }, { status: 409 });

  const protocol = {
    preregistered: true,
    approved_by_user_id: user.id,
    approved_at: new Date().toISOString(),
    hypothesis_statement: hypothesis.statement,
    metric: { name: metricName, direction: 'higher_is_better', defined_before_execution: true },
    baseline: { version: baselineVersion },
    candidate: { version: candidateVersion },
    minimum_sample_size: 30,
    dataset_manifest_sha256: hashDatasetManifest(datasetManifest),
    artifact_integrity: 'sha256_canonical_json_v1',
    analysis: 'paired_mean_difference_95pct_normal_approximation',
    execution_mode: 'manual_result_submission',
    note: 'No code is executed by this API. Results must come from a controlled, reproducible external run.',
  };
  const { data: claimed, error: updateError } = await db.from('krypton_ai_hypotheses')
    .update({ status: 'testing', updated_at: new Date().toISOString() })
    .eq('id', hypothesisId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).eq('status', 'proposed')
    .select('id').maybeSingle();
  if (updateError) return NextResponse.json({ message: 'Falha ao aprovar hipótese.' }, { status: 500 });
  if (!claimed) return NextResponse.json({ message: 'A hipótese já foi aprovada ou mudou de estado.' }, { status: 409 });

  const { data: experiment, error: insertError } = await db.from('krypton_ai_experiments').insert({
    workspace_id: workspaceId, owner_user_id: user.id, hypothesis_id: hypothesisId,
    name, experiment_type: experimentType, protocol, dataset_manifest: datasetManifest, status: 'planned',
  }).select('id,name,experiment_type,protocol,dataset_manifest,status,created_at').single();
  if (insertError || !experiment) {
    await db.from('krypton_ai_hypotheses').update({ status: 'proposed', updated_at: new Date().toISOString() })
      .eq('id', hypothesisId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).eq('status', 'testing');
    return NextResponse.json({ message: 'Não foi possível criar o protocolo.' }, { status: 500 });
  }

  await db.from('krypton_ai_audit_events').insert({
    workspace_id: workspaceId, owner_user_id: user.id, actor_user_id: user.id,
    event_type: 'experiment.approved_and_planned', entity_type: 'experiment', entity_id: experiment.id,
    details: { hypothesis_id: hypothesisId, experiment_type: experimentType, metric_name: metricName, dataset_items: datasetManifest.length },
  });
  return NextResponse.json({ experiment }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
}
