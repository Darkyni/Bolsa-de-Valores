'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertCircle, RefreshCw } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type Point = { date: string; netAssetValue: number | null; netFlow: number };
type Payload = { status: string; source: string; points: Point[]; retrievedAt?: string; message?: string };
const periods = [{ id: '3m', label: '3 meses' }, { id: '6m', label: '6 meses' }, { id: '1y', label: '1 ano' }, { id: '3y', label: '3 anos' }, { id: '5y', label: '5 anos' }];
const money = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value);

export function FundHistory({ cnpj }: { cnpj: string }) {
  const [period, setPeriod] = useState('1y');
  const [metric, setMetric] = useState<'netAssetValue' | 'netFlow'>('netAssetValue');
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (selectedPeriod = period) => {
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/funds/${cnpj}/history?period=${selectedPeriod}`, { cache: 'no-store' });
      const result = await response.json() as Payload;
      if (!response.ok || result.status !== 'ok') throw new Error(result.message || 'Não foi possível carregar o histórico.');
      setPayload(result);
    } catch (cause) {
      setPayload(null);
      setError(cause instanceof Error ? cause.message : 'Falha inesperada na consulta.');
    } finally { setLoading(false); }
  }, [cnpj, period]);

  useEffect(() => { void load(period); }, [load, period]);

  const points = useMemo(() => (payload?.points ?? []).filter(point => metric === 'netAssetValue' ? point.netAssetValue !== null : true).map(point => ({
    ...point,
    value: metric === 'netAssetValue' ? point.netAssetValue ?? 0 : point.netFlow,
  })), [payload, metric]);
  const latest = points.at(-1)?.value;

  return <div className="fund-history-panel">
    <div className="fund-history-controls">
      <div><span className="eyebrow">SÉRIE HISTÓRICA · CVM</span><strong>Entenda a evolução do fundo</strong></div>
      <div className="fund-history-selects">
        <label><span className="sr-only">Indicador histórico</span><select value={metric} onChange={event => setMetric(event.target.value as 'netAssetValue' | 'netFlow')}><option value="netAssetValue">Patrimônio líquido</option><option value="netFlow">Captação líquida diária</option></select></label>
        <label><span className="sr-only">Período histórico</span><select value={period} onChange={event => setPeriod(event.target.value)}>{periods.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label>
        <button type="button" className="refresh-button" onClick={() => void load()} disabled={loading} aria-label="Atualizar histórico"><RefreshCw size={13}/></button>
      </div>
    </div>
    {loading ? <div className="fund-history-state">Consultando observações históricas…</div> : null}
    {error ? <div className="fund-history-state error"><AlertCircle size={15}/>{error}</div> : null}
    {!loading && !error && points.length === 0 ? <div className="fund-history-state">Não há observações para o período selecionado. Isso não significa que o fundo não exista; a série pode ainda não ter sido importada.</div> : null}
    {!loading && !error && points.length > 0 ? <>
      <div className="fund-history-summary"><strong>{money(latest ?? 0)}</strong><span>{metric === 'netAssetValue' ? 'Último patrimônio informado' : 'Última captação líquida diária'}</span><small>Primeira observação do período: {new Date(`${points[0].date}T12:00:00`).toLocaleDateString('pt-BR')}</small></div>
      <div className="fund-history-chart" role="img" aria-label={metric === 'netAssetValue' ? 'Evolução histórica do patrimônio líquido' : 'Evolução histórica da captação líquida diária'}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 10, right: 12, left: 8, bottom: 2 }}>
            <CartesianGrid stroke="#edf0f3" strokeDasharray="3 3" vertical={false}/>
            <XAxis dataKey="date" tickFormatter={value => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })} tick={{ fill: '#8994a0', fontSize: 10 }} axisLine={false} tickLine={false} minTickGap={30}/>
            <YAxis tickFormatter={value => new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(value)} tick={{ fill: '#8994a0', fontSize: 10 }} axisLine={false} tickLine={false} width={48}/>
            <Tooltip labelFormatter={value => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR')} formatter={value => [money(Number(value)), metric === 'netAssetValue' ? 'Patrimônio líquido' : 'Captação líquida']} contentStyle={{ border: '1px solid #e4e8ed', borderRadius: 4, fontSize: 11 }}/>
            <Line type="monotone" dataKey="value" stroke="#527b9f" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: '#b89a61', stroke: '#fff', strokeWidth: 2 }} isAnimationActive={false}/>
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="fund-history-foot"><span><Activity size={12}/>{points.length} observações</span><span>Fonte: {payload?.source}</span>{payload?.retrievedAt ? <span>Consulta: {new Date(payload.retrievedAt).toLocaleString('pt-BR')}</span> : null}</div>
      <p className="fund-history-note">Patrimônio líquido é agregado entre subclasses quando necessário. Captação líquida corresponde a captações menos resgates no dia; não representa rentabilidade. Dados podem conter atrasos e reapresentações.</p>
    </> : null}
  </div>;
}
