'use client';

import { useEffect, useState } from 'react';
import { Activity, ExternalLink, RefreshCw } from 'lucide-react';

type Indicator = {
  id: string; name: string; value: number; unit: string; referenceDate: string;
  frequency: 'daily' | 'monthly'; source: string; sourceUrl: string;
  freshness: 'recent' | 'delayed' | 'historical';
};
type ApiResponse = { retrievedAt: string; indicators: Indicator[]; errors: { id: string; message: string }[]; coverage: string };
const freshnessLabel: Record<Indicator['freshness'], string> = { recent: 'Recente', delayed: 'Defasado', historical: 'Histórico' };
const formatValue = (item: Indicator) => new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: item.id === 'usd' ? 4 : 2, maximumFractionDigits: 4,
}).format(item.value);

export function EconomicIndicators() {
  const [data, setData] = useState<ApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  async function load(silent = false) {
    if (!silent) setLoading(true); setError(false);
    try {
      const response = await fetch('/api/economic-indicators', { cache: 'no-store' });
      const payload = await response.json() as ApiResponse;
      setData(payload); setError(!response.ok && payload.indicators.length === 0);
    } catch { setError(true); } finally { setLoading(false); }
  }
  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return <section className="economic-section" aria-labelledby="economic-title">
    <div className="economic-heading"><div><span className="eyebrow">FONTE OFICIAL · BANCO CENTRAL</span><h2 id="economic-title">Indicadores econômicos brasileiros</h2><p>Dados públicos do SGS. A data de referência é exibida separadamente da hora de consulta.</p></div>
      <button className="refresh-button" onClick={() => void load()} disabled={loading}><RefreshCw size={14} className={loading ? 'spin' : ''}/> Atualizar consulta</button>
    </div>
    {loading && !data ? <div className="economic-state">Consultando as séries oficiais do Banco Central…</div> : null}
    {error ? <div className="economic-state">Não foi possível consultar o Banco Central agora. Tente novamente mais tarde.</div> : null}
    {data?.indicators.length ? <>
      <div className="economic-grid">{data.indicators.map((item) => <article className="economic-card" key={item.id}>
        <div className="economic-card-top"><span>{item.name}</span><span className={`freshness ${item.freshness}`}>{freshnessLabel[item.freshness]}</span></div>
        <strong>{formatValue(item)} <small>{item.unit}</small></strong>
        <div className="economic-meta"><span>Referência: {new Date(`${item.referenceDate}T12:00:00`).toLocaleDateString('pt-BR')}</span><a href={item.sourceUrl} target="_blank" rel="noreferrer" aria-label={`Abrir fonte de ${item.name}`}><ExternalLink size={13}/></a></div>
      </article>)}</div>
      {data.errors.length > 0 ? <p className="economic-partial"><Activity size={13}/> Cobertura parcial: algumas séries não responderam e foram omitidas.</p> : null}
      <div className="economic-source">Consulta processada em {new Date(data.retrievedAt).toLocaleString('pt-BR')} · {data.coverage} séries · Fonte: Banco Central do Brasil (SGS).</div>
    </> : null}
  </section>;
}
