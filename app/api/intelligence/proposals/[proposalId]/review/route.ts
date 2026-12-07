import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, context: { params: Promise<{ proposalId: string }> }) {
  const db = await createSupabaseServerClient();
  if (!db) return NextResponse.json({ message: 'Banco não configurado.' }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ message: 'Autenticação necessária.' }, { status: 401 });

  const { proposalId } = await context.params;
  const body = await req.json().catch(() => null) as { workspaceId?: unknown; decision?: unknown } | null;
  const workspaceId = typeof body?.workspaceId === 'string' ? body.workspaceId : '';
  const decision = body?.decision === 'approve' || body?.decision === 'reject' ? body.decision : null;
  if (!workspaceId || !decision) return NextResponse.json({ message: 'Informe workspace e decisão aprovar/rejeitar.' }, { status: 400 });

  const { data: proposal, error: lookupError } = await db.from('krypton_ai_improvement_proposals')
    .select('id,status,title').eq('id', proposalId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).maybeSingle();
  if (lookupError) return NextResponse.json({ message: 'Falha ao consultar proposta.' }, { status: 500 });
  if (!proposal || proposal.status !== 'pending_review') return NextResponse.json({ message: 'A proposta não existe ou já foi revisada.' }, { status: 409 });

  const now = new Date().toISOString();
  const nextStatus = decision === 'approve' ? 'approved' : 'rejected';
  const { data: updated, error: updateError } = await db.from('krypton_ai_improvement_proposals')
    .update({ status: nextStatus, reviewed_by: user.id, reviewed_at: now, updated_at: now })
    .eq('id', proposalId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).eq('status', 'pending_review')
    .select('id,title,rationale,change_scope,expected_benefit,risk_assessment,status,reviewed_by,reviewed_at').maybeSingle();
  if (updateError) return NextResponse.json({ message: 'Falha ao registrar a revisão.' }, { status: 500 });
  if (!updated) return NextResponse.json({ message: 'A proposta foi revisada em outra sessão.' }, { status: 409 });

  const { error: auditError } = await db.from('krypton_ai_audit_events').insert({
    workspace_id: workspaceId, owner_user_id: user.id, actor_user_id: user.id,
    event_type: decision === 'approve' ? 'improvement.approved' : 'improvement.rejected',
    entity_type: 'improvement_proposal', entity_id: proposalId,
    details: { decision, previous_status: 'pending_review', next_status: nextStatus },
  });
  if (auditError) {
    await db.from('krypton_ai_improvement_proposals').update({ status: 'pending_review', reviewed_by: null, reviewed_at: null, updated_at: new Date().toISOString() })
      .eq('id', proposalId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).eq('status', nextStatus);
    return NextResponse.json({ message: 'Não foi possível registrar a trilha de auditoria; a revisão foi revertida.' }, { status: 500 });
  }
  return NextResponse.json({
    proposal: updated,
    message: decision === 'approve'
      ? 'Proposta aprovada para implementação controlada. Nenhuma alteração foi aplicada automaticamente.'
      : 'Proposta rejeitada e decisão registrada no histórico.',
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
