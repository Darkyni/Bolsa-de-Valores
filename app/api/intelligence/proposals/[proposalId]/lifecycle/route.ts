import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { nextProposalStatus, validateImplementationReference, type ProposalLifecycleAction, type ProposalStatus } from '@/lib/intelligence/proposal-lifecycle';

export const dynamic = 'force-dynamic';

export async function PATCH(req: NextRequest, context: { params: Promise<{ proposalId: string }> }) {
  const db = await createSupabaseServerClient();
  if (!db) return NextResponse.json({ message: 'Banco não configurado.' }, { status: 503 });
  const { data: { user } } = await db.auth.getUser();
  if (!user) return NextResponse.json({ message: 'Autenticação necessária.' }, { status: 401 });

  const { proposalId } = await context.params;
  const body = await req.json().catch(() => null) as { workspaceId?: unknown; action?: unknown; implementationRef?: unknown } | null;
  const workspaceId = typeof body?.workspaceId === 'string' ? body.workspaceId : '';
  const action = body?.action === 'mark_implemented' || body?.action === 'mark_rolled_back' ? body.action as ProposalLifecycleAction : null;
  const implementationRef = typeof body?.implementationRef === 'string' ? body.implementationRef.trim() : '';
  if (!workspaceId || !action || !validateImplementationReference(implementationRef)) {
    return NextResponse.json({ message: 'Informe workspace, ação válida e link HTTPS de PR/commit do repositório Bolsa-de-Valores.' }, { status: 400 });
  }

  const { data: proposal, error: lookupError } = await db.from('krypton_ai_improvement_proposals')
    .select('id,status,title,implementation_ref').eq('id', proposalId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).maybeSingle();
  if (lookupError) return NextResponse.json({ message: 'Falha ao consultar proposta.' }, { status: 500 });
  if (!proposal) return NextResponse.json({ message: 'Proposta não encontrada.' }, { status: 404 });

  const nextStatus = nextProposalStatus(proposal.status as ProposalStatus, action);
  if (!nextStatus) return NextResponse.json({ message: 'Transição inválida. Somente propostas aprovadas podem ser marcadas como implementadas; somente implementações podem ser revertidas.' }, { status: 409 });

  const now = new Date().toISOString();
  const { data: updated, error: updateError } = await db.from('krypton_ai_improvement_proposals')
    .update({ status: nextStatus, implementation_ref: implementationRef, updated_at: now })
    .eq('id', proposalId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).eq('status', proposal.status)
    .select('id,title,status,implementation_ref,updated_at').maybeSingle();
  if (updateError) return NextResponse.json({ message: 'Falha ao atualizar o ciclo de vida.' }, { status: 500 });
  if (!updated) return NextResponse.json({ message: 'A proposta mudou de estado em outra sessão.' }, { status: 409 });

  const eventType = action === 'mark_implemented' ? 'improvement.implemented' : 'improvement.rolled_back';
  const { error: auditError } = await db.from('krypton_ai_audit_events').insert({
    workspace_id: workspaceId, owner_user_id: user.id, actor_user_id: user.id,
    event_type: eventType, entity_type: 'improvement_proposal', entity_id: proposalId,
    details: { previous_status: proposal.status, next_status: nextStatus, implementation_ref: implementationRef, previous_implementation_ref: proposal.implementation_ref },
  });
  if (auditError) {
    await db.from('krypton_ai_improvement_proposals').update({
      status: proposal.status, implementation_ref: proposal.implementation_ref, updated_at: new Date().toISOString(),
    }).eq('id', proposalId).eq('workspace_id', workspaceId).eq('owner_user_id', user.id).eq('status', nextStatus);
    return NextResponse.json({ message: 'Não foi possível registrar a trilha de auditoria; a atualização foi revertida.' }, { status: 500 });
  }

  return NextResponse.json({
    proposal: updated,
    message: action === 'mark_implemented'
      ? 'Implementação registrada. O Krypton não executou nem publicou o código.'
      : 'Reversão registrada. O Krypton não executou o rollback; apenas vinculou o commit informado.',
  }, { headers: { 'Cache-Control': 'private, no-store' } });
}
