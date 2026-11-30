'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, RefreshCw } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type Point = { date: string; value: number };
type ResponseData = { points: Point[]; retrievedAt: string; source: string; error?: string };
const indicators = [
  { id: 'selic', label: 'Selic — meta', unit: '% a.a.' },
  { id: 'cdi', label: 'CDI anualizado', unit: '% a.a.' },
  { id: 'ipca', label: 'IPCA mensal', unit: '%' },
  { id: 'usd', label: 'Dólar — venda', unit: 'R$/US$' },
] as const;
const periods = [{ id: '1m', label: '1M' }, { id: '3m', label: '3M' }, { id: '6m', label: '6M' }, { id: '1y', label: '1A' }, { id: '5y', label: '5A' }] as const;

export function EconomicHistoryChart() {
  const [indicator, setIndicator] = useState<string>('selic');
  const [period, setPeriod] = useState<string>('1y');
  const [data, setData] = useState<ResponseData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const selected = indicators.find((item) => item.id === indicator) ?? indicators[0];

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError(false);
    try {
      const response = await fetch(`/api/economic-history?indicator=${indicator}&period=${period}`, { cache: 'no-store' });
      const payload = await response.json() as ResponseData;
      if (!response.ok) throw new Error(payload.error ?? 'Falha na consulta');
      setData(payload);
    } catch { setError(true); } finally { if (!silent) setLoading(false); }
  }, [indicator, period]);

  useEffect(() => { void load(); const timer = window.setInterval(() => { if (document.visibilityState === 'visible') void load(true); }, 60_000); return () => window.clearInterval(timer); }, [load]);
  const formatter = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: indicator === 'usd' ? 4 : 3 });

  return <section className="history-panel" aria-labelledby="history-title">
    <div className="history-heading">
      <div><span className="eyebrow">SÉRIES TEMPORAIS · SGS</span><h2 id="history-title">Evolução histórica</h2><p>Observações publicadas pelo Banco Central, sem interpolação de valores ausentes.</p></div>
      <button className="refresh-button" onClick={() => void load()} disabled={loading}><RefreshCw size={13} className={loading ? 'spin' : ''}/> Atualizar</button>
    </div>
    <div className="history-controls">
      <label>Indicador<select value={indicator} onChange={(event) => setIndicator(event.target.value)}>{indicators.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
      <div className="period-controls" aria-label="Período do gráfico">{periods.map((item) => <button key={item.id} className={period === item.id ? 'selected' : ''} onClick={() => setPeriod(item.id)} aria-pressed={period === item.id}>{item.label}</button>)}</div>
    </div>
    {loading && !data ? <div className="history-state">Consultando histórico oficial…</div> : null}
    {error ? <div className="history-state">Não foi possível carregar o histórico. Tente novamente.</div> : null}
    {!loading && !error && data?.points.length === 0 ? <div className="history-state">A fonte não retornou observações para este período.</div> : null}
    {data?.points.length ? <>
      <div className="history-chart" role="img" aria-label={`Gráfico histórico de ${selected.label}`}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.points} margin={{ top: 12, right: 16, left: 2, bottom: 4 }}>
            <CartesianGrid stroke="#edf0f3" strokeDasharray="3 3" vertical={false}/>
            <XAxis dataKey="date" tickFormatter={(value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })} tick={{ fill: '#8994a0', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={28}/>
            <YAxis domain={['auto', 'auto']} tick={{ fill: '#8994a0', fontSize: 10 }} axisLine={false} tickLine={false} width={48} tickFormatter={(value: number) => formatter.format(value)}/>
            <Tooltip labelFormatter={(value) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR')} formatter={(value) => [`${formatter.format(Number(value))} ${selected.unit}`, selected.label]} contentStyle={{ border: '1px solid #e4e8ed', borderRadius: 4, fontSize: 11 }}/>
            <Line type="monotone" dataKey="value" stroke="#527b9f" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: '#b89a61', stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false}/>
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="history-foot"><span><Activity size={12}/> {data.points.length} observações</span><span>Consulta: {new Date(data.retrievedAt).toLocaleString('pt-BR')}</span><span>Fonte: {data.source}</span></div>
    </> : null}
  </section>;
}
