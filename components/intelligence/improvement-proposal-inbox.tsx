'use client';

import { useState } from 'react';

type Proposal = {
  id: string;
  title: string;
  rationale: string;
  change_scope: string;
  expected_benefit: string;
  risk_assessment: string;
  status: string;
  created_at: string;
  reviewed_at: string | null;
};

export function ImprovementProposalInbox({ workspaceId, initialProposals }: { workspaceId: string; initialProposals: Proposal[] }) {
  const [proposals, setProposals] = useState(initialProposals);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function review(proposalId: string, decision: 'approve' | 'reject') {
    setBusyId(proposalId); setError(''); setMessage('');
    try {
      const response = await fetch('/api/intelligence/proposals/' + proposalId + '/review', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, decision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Não foi possível revisar a proposta.');
      setProposals(current => current.map(item => item.id === proposalId ? { ...item, ...data.proposal } : item));
      setMessage(data.message);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Falha inesperada ao revisar proposta.');
    } finally {
      setBusyId(null);
    }
  }

  return <section className="panel" style={{ padding: 20, marginBottom: 20 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
      <div>
        <span className="eyebrow">ADAPTAÇÃO CONTROLADA</span>
        <h2 style={{ margin: '6px 0' }}>Caixa de propostas de melhoria</h2>
        <p style={{ color: 'var(--muted)', margin: 0 }}>Histórico persistente de recomendações geradas pelas avaliações, com revisão humana.</p>
      </div>
      <span className="intelligence-status">{proposals.filter(item => item.status === 'pending_review').length} pendentes</span>
    </div>
    {error ? <p role="alert" style={{ color: 'var(--danger,#d66)' }}>{error}</p> : null}
    {message ? <p role="status">{message}</p> : null}
    {!proposals.length ? <p style={{ color: 'var(--muted)', marginTop: 16 }}>Nenhuma proposta registrada até o momento. As propostas aparecerão aqui após a avaliação de benchmarks.</p> : (
      <div style={{ display: 'grid', gap: 14, marginTop: 16 }}>
        {proposals.map(proposal => (
          <article key={proposal.id} style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <strong>{proposal.title}</strong>
              <span className="intelligence-status">{proposal.status === 'pending_review' ? 'Aguardando revisão' : proposal.status === 'approved' ? 'Aprovada' : proposal.status === 'rejected' ? 'Rejeitada' : proposal.status}</span>
            </div>
            <p>{proposal.rationale}</p>
            <p><small>Escopo: {proposal.change_scope} · Criada em {new Date(proposal.created_at).toLocaleString('pt-BR')}</small></p>
            <p><strong>Benefício esperado:</strong> {proposal.expected_benefit}</p>
            <p><strong>Riscos:</strong> {proposal.risk_assessment}</p>
            {proposal.status === 'pending_review' ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button className="primary-button" type="button" disabled={busyId !== null} onClick={() => review(proposal.id, 'approve')}>{busyId === proposal.id ? 'Registrando…' : 'Aprovar'}</button>
              <button className="secondary-button" type="button" disabled={busyId !== null} onClick={() => review(proposal.id, 'reject')}>Rejeitar</button>
            </div> : <small style={{ color: 'var(--muted)' }}>Revisada em {proposal.reviewed_at ? new Date(proposal.reviewed_at).toLocaleString('pt-BR') : 'data indisponível'} · nenhuma alteração técnica foi aplicada automaticamente</small>}
          </article>
        ))}
      </div>
    )}
  </section>;
}
