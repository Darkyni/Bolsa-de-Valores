'use client';

import { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, ShieldCheck, AlertCircle } from 'lucide-react';

type Provider = { id: string; label: string; configured: boolean; status: string; coverage: string[]; note: string; health?: { availability: string; httpStatus: number | null; latencyMs: number } | null };
type StatusPayload = { generatedAt: string; policy: string; providers: Provider[]; summary: { total: number; configured: number; pending: number } };

export function DataSourceStatus() {
  const [data, setData] = useState<StatusPayload | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async (probe = false) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch('/api/market-data/status' + (probe ? '?probe=1' : ''), { cache: 'no-store' });
      if (!response.ok) throw new Error('Não foi possível consultar o status.');
      setData(await response.json() as StatusPayload);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao consultar o status.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(false); }, [refresh]);

  return <section className="section-block">
    <div className="section-heading">
      <div><span className="eyebrow">TRANSPARÊNCIA E PROCEDÊNCIA</span><h2>Conectividade das fontes</h2></div>
      <button className="outline-button" onClick={() => void refresh(true)} disabled={loading}><RefreshCw size={14}/> Atualizar</button>
    </div>
    {loading && <div className="tool-intro"><Database size={17}/> Consultando configuração das fontes…</div>}
    {error && <div className="tool-intro"><AlertCircle size={17}/>{error}</div>}
    {data && <>
      <div className="tool-intro"><ShieldCheck size={18}/><p>{data.policy} A verificação testa a resposta HTTP do endpoint; não garante cobertura de todos os ativos, atualização em tempo real ou licença de redistribuição.</p></div>
      <div className="indicator-grid">
        {data.providers.map((provider) => <article className="indicator-card" key={provider.id}>
          <div className="indicator-top"><span className="ticker-icon"><Database size={16}/></span><span className="instrument-type">{provider.health?.availability === 'reachable' ? 'Endpoint respondeu' : provider.health ? 'Falha na consulta' : provider.configured ? 'Implementado · não verificado' : 'Pendente'}</span></div>
          <div className="instrument-name">{provider.label}</div>
          <div className="instrument-foot"><span className="data-unavailable compact">{provider.health ? provider.health.availability === 'reachable' ? `HTTP ${provider.health.httpStatus} · ${provider.health.latencyMs} ms` : `Sem resposta · ${provider.health.httpStatus ?? 'timeout'}` : provider.configured ? 'Clique em Atualizar para testar' : 'Requer integração'}</span></div>
          <p>{provider.note}</p>
          <small>{provider.coverage.join(' · ')}</small>
        </article>)}
      </div>
      <p className="source-label">Integrações implementadas: {data.summary.configured} de {data.summary.total} · pendentes: {data.summary.pending}</p>
      <p className="source-label">Consulta: {new Date(data.generatedAt).toLocaleString('pt-BR')}</p>
    </>}
  </section>;
}
