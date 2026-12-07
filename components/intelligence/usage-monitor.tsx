'use client';

// Displays only provider-reported token counts; monetary pricing is intentionally not inferred.

import { useEffect, useState } from 'react';
import { Activity, Coins, Gauge, MessageSquareText } from 'lucide-react';

type ModelUsage = { model: string; requests: number; meteredRequests: number; promptTokens: number; completionTokens: number; totalTokens: number };
type UsageSummary = {
  periodDays: number; requests: number; meteredRequests: number; unmeteredRequests: number;
  promptTokens: number; completionTokens: number; totalTokens: number; costUsd: null; costNote: string;
  byModel: ModelUsage[]; truncated: boolean;
};
const number = (value: number) => new Intl.NumberFormat('pt-BR').format(value);

export function UsageMonitor({ workspaceId }: { workspaceId: string }) {
  const [usage, setUsage] = useState<UsageSummary | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    fetch(`/api/intelligence/usage?workspaceId=${encodeURIComponent(workspaceId)}`, { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.message || 'Falha ao consultar consumo.');
        return data as UsageSummary;
      })
      .then((data) => { if (active) setUsage(data); })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : 'Falha ao consultar consumo.'); });
    return () => { active = false; };
  }, [workspaceId]);

  return (
    <section className="panel" style={{ padding: 18, marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div><span className="eyebrow">OBSERVABILIDADE · 30 DIAS</span><h2 style={{ margin: '5px 0 0' }}>Uso dos modelos</h2></div>
        <span className="intelligence-status">Tokens medidos, sem custo estimado</span>
      </div>
      {error ? <p role="alert" style={{ color: 'var(--danger, #d66)' }}>{error}</p> : !usage ? <p style={{ color: 'var(--muted)' }}>Carregando métricas...</p> : (
        <>
          <div className="intelligence-metrics-grid">
            <article><MessageSquareText size={17}/><small className="eyebrow">Chamadas</small><strong style={{ display: 'block', fontSize: 24, marginTop: 5 }}>{number(usage.requests)}</strong></article>
            <article><Coins size={17}/><small className="eyebrow">Tokens medidos</small><strong style={{ display: 'block', fontSize: 24, marginTop: 5 }}>{number(usage.totalTokens)}</strong></article>
            <article><Activity size={17}/><small className="eyebrow">Entrada</small><strong style={{ display: 'block', fontSize: 24, marginTop: 5 }}>{number(usage.promptTokens)}</strong></article>
            <article><Gauge size={17}/><small className="eyebrow">Saída</small><strong style={{ display: 'block', fontSize: 24, marginTop: 5 }}>{number(usage.completionTokens)}</strong></article>
          </div>
          {usage.byModel.length ? <div style={{ marginTop: 14, display: 'grid', gap: 8 }}>
            {usage.byModel.map((item) => <div key={item.model} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', borderTop: '1px solid var(--border)', paddingTop: 8 }}>
              <span>{item.model}<small style={{ display: 'block', color: 'var(--muted)' }}>{item.requests} chamadas · {item.meteredRequests} com tokens reportados</small></span>
              <strong>{number(item.totalTokens)} tokens</strong>
            </div>)}
          </div> : <p style={{ color: 'var(--muted)', marginTop: 12 }}>Nenhuma chamada a modelo foi registrada neste período.</p>}
          <small style={{ display: 'block', color: 'var(--muted)', marginTop: 12 }}>{usage.costNote}{usage.truncated ? ' A consulta atingiu o limite de 1.000 eventos; o total pode estar incompleto.' : ''}</small>
        </>
      )}
    </section>
  );
}
