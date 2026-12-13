'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldCheck, AlertCircle } from 'lucide-react';
import { KryptonDataIcon } from '@/components/icons/krypton-data-icon';

type Provider = {
  id: string; label: string; configured: boolean; status: string; coverage: string[]; note: string;
  configurationHint?: string;
  health?: { availability: string; httpStatus: number | null; latencyMs: number } | null;
};
type StatusPayload = {
  generatedAt: string; policy: string; providers: Provider[];
  summary: { total: number; configured: number; pending: number; reachable?: number; failed?: number };
};

function statusLabel(provider: Provider) {
  if (!provider.configured) return 'Integração pendente';
  if (provider.health?.availability === 'reachable') return 'Endpoint respondeu';
  if (provider.health) return provider.health.availability === 'provider_error' ? 'Provedor retornou erro' : 'Sem conexão';
  return 'Implementado · não testado';
}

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
      <button className="outline-button" onClick={() => void refresh(true)} disabled={loading}><RefreshCw size={14}/> {loading ? 'Verificando' : 'Testar conexões'}</button>
    </div>
    {loading && <div className="tool-intro"><KryptonDataIcon size={19}/> Consultando configuração das fontes…</div>}
    {error && <div className="tool-intro"><AlertCircle size={17}/>{error}</div>}
    {data && <>
      <div className="tool-intro"><ShieldCheck size={18}/><p>{data.policy}</p></div>
      <div className="indicator-grid">
        {data.providers.map((provider) => <article className="indicator-card" key={provider.id}>
          <div className="indicator-top"><span className="ticker-icon"><KryptonDataIcon size={18}/></span><span className="instrument-type">{statusLabel(provider)}</span></div>
          <div className="instrument-name">{provider.label}</div>
          <div className="instrument-foot"><span className="data-unavailable compact">{provider.health ? provider.health.availability === 'reachable' ? `HTTP ${provider.health.httpStatus} · ${provider.health.latencyMs} ms` : `Sem resposta · ${provider.health.httpStatus ?? 'timeout'}` : provider.configured ? 'Teste ainda não executado' : 'Requer integração/configuração'}</span></div>
          <p>{provider.note}</p>
          {provider.configurationHint && <small>{provider.configurationHint}</small>}
          <small>{provider.coverage.join(' · ')}</small>
        </article>)}
      </div>
      <p className="source-label">Configuradas: {data.summary.configured} de {data.summary.total} · pendentes: {data.summary.pending}{data.summary.reachable !== undefined ? ` · endpoints acessíveis: ${data.summary.reachable} · falhas: ${data.summary.failed ?? 0}` : ''}</p>
      <p className="source-label">Consulta: {new Date(data.generatedAt).toLocaleString('pt-BR')}</p>
    </>}
  </section>;
}
