'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowDownRight, ArrowUpRight, BookmarkPlus, Building2, Search, ShieldCheck } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { GlobalEquitiesResearch } from '@/components/markets/global-equities-research';

type Asset = { symbol: string; name: string; sector: string; exchange: string; country: string; currency: string; instrumentType?: string; catalogOrigin?: string; nubankAvailability?: string };
type Point = { date: string; close: number; volume: number | null };
type Quote = { symbol: string; name: string; price: number; currency: string; exchange: string; marketState: string; asOf: string | null; previousClose: number | null; changePercent: number | null; dayHigh: number | null; dayLow: number | null; volume: number | null; fiftyTwoWeekHigh: number | null; fiftyTwoWeekLow: number | null; points: Point[]; source: string; sourceUrl: string; quality: string; note: string };
type Payload = { assets?: Asset[]; coverage?: string; message?: string };
type IndexQuote = { symbol: string; name: string; region: string; price: number; currency: string; changePercent: number|null; asOf: string|null };
type Fundamentals = { companyName: string; source: string; sourceUrl: string; checkedAt: string; coverage: string; metrics: Record<string, number | null>; annual: { revenue: Array<{year:number;value:number}>; netIncome: Array<{year:number;value:number}>; dilutedEps: Array<{year:number;value:number}>; operatingCashFlow: Array<{year:number;value:number}> } };
const money = (value: number | null | undefined, currency = 'USD') => value == null ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency, maximumFractionDigits: 2 }).format(value);
const compact = (value: number | null | undefined) => value == null ? '—' : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
const pct = (value: number | null | undefined) => value == null ? '—' : `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
const date = (value: string | null | undefined) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Não informado';

export function GlobalEquitiesExperience() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [coverage, setCoverage] = useState('');
  const [indices, setIndices] = useState<IndexQuote[]>([]);
  const [indicesMessage, setIndicesMessage] = useState('Consultando índices internacionais…');
  const [search, setSearch] = useState('');
  const [sector, setSector] = useState('Todos');
  const [selected, setSelected] = useState('NVDA');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [range, setRange] = useState('3mo');
  const [compare, setCompare] = useState<string[]>(['NVDA', 'AMD']);
  const [compareData, setCompareData] = useState<Record<string, Quote>>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [watch, setWatch] = useState<string[]>([]);
  const [watchMessage, setWatchMessage] = useState('');
  const [watchBusy, setWatchBusy] = useState(false);
  const [fundamentals, setFundamentals] = useState<Fundamentals | null>(null);
  const [fundamentalsLoading, setFundamentalsLoading] = useState(false);
  const [fundamentalsError, setFundamentalsError] = useState('');
  const [tab, setTab] = useState<'overview' | 'compare' | 'sectors'>('overview');

  useEffect(() => {
    fetch('/api/global-equities', { cache: 'no-store' }).then(async (r) => {
      const p = await r.json() as Payload;
      if (!r.ok) throw new Error(p.message || 'Catálogo indisponível');
      setAssets(p.assets ?? []); setCoverage(p.coverage ?? '');
    }).catch((e) => setError(e instanceof Error ? e.message : 'Catálogo indisponível'));
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/global-equities/indices', { cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json() as { indices?: IndexQuote[]; coverage?: string; message?: string };
        if (!response.ok) throw new Error(payload.message || 'Índices indisponíveis.');
        if (active) { setIndices(payload.indices ?? []); setIndicesMessage(payload.coverage ?? ''); }
      })
      .catch((cause) => { if (active) setIndicesMessage(cause instanceof Error ? cause.message : 'Índices indisponíveis.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true); setError('');
    fetch('/api/global-equities?symbol=' + encodeURIComponent(selected) + '&range=' + range, { cache: 'no-store' })
      .then(async (r) => { const p = await r.json() as { data?: Quote; message?: string }; if (!r.ok || !p.data) throw new Error(p.message || 'Cotação indisponível'); if (active) setQuote(p.data); })
      .catch((e) => { if (active) { setQuote(null); setError(e instanceof Error ? e.message : 'Cotação indisponível'); } })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [selected, range]);

  useEffect(() => {
    let active = true;
    Promise.all(compare.map(async (symbol) => {
      try { const r = await fetch('/api/global-equities?symbol=' + symbol + '&range=1mo', { cache: 'no-store' }); const p = await r.json() as { data?: Quote }; return p.data ? [symbol, p.data] as const : null; } catch { return null; }
    })).then((rows) => { if (active) setCompareData(Object.fromEntries(rows.filter((row): row is readonly [string, Quote] => row !== null))); });
    return () => { active = false; };
  }, [compare]);

  useEffect(() => {
    let active = true;
    setFundamentals(null); setFundamentalsLoading(true); setFundamentalsError('');
    fetch('/api/global-equities/fundamentals?symbol=' + encodeURIComponent(selected), { cache: 'no-store' })
      .then(async (response) => { const payload = await response.json() as Fundamentals & { message?: string }; if (!response.ok) throw new Error(payload.message || 'Fundamentos indisponíveis.'); if (active) setFundamentals(payload); })
      .catch((cause) => { if (active) setFundamentalsError(cause instanceof Error ? cause.message : 'Fundamentos indisponíveis.'); })
      .finally(() => { if (active) setFundamentalsLoading(false); });
    return () => { active = false; };
  }, [selected]);

  useEffect(() => {
    let active = true;
    fetch('/api/global-equities/watchlist', { cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json() as { items?: Array<{ symbol: string }>; message?: string };
        if (!response.ok) throw new Error(payload.message || 'Não foi possível carregar sua lista.');
        if (active) setWatch((payload.items ?? []).map((item) => item.symbol));
      })
      .catch((cause) => { if (active) setWatchMessage(cause instanceof Error ? cause.message : 'Entre na sua conta para sincronizar sua lista.'); });
    return () => { active = false; };
  }, []);

  const sectors = useMemo(() => ['Todos', ...Array.from(new Set(assets.map((asset) => asset.sector))).sort()], [assets]);
  const filtered = assets.filter((asset) => (sector === 'Todos' || asset.sector === sector) && (!search || [asset.symbol, asset.name, asset.sector, asset.country, asset.exchange].some((value) => value.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR')))));
  const toggleCompare = (symbol: string) => setCompare((current) => current.includes(symbol) ? current.filter((item) => item !== symbol) : current.length < 5 ? [...current, symbol] : current);
  const toggleWatch = async (asset: Asset) => {
    if (watchBusy) return;
    setWatchBusy(true); setWatchMessage('');
    const isSaved = watch.includes(asset.symbol);
    try {
      const response = await fetch(isSaved ? `/api/global-equities/watchlist?symbol=${encodeURIComponent(asset.symbol)}` : '/api/global-equities/watchlist', {
        method: isSaved ? 'DELETE' : 'POST',
        headers: isSaved ? undefined : { 'Content-Type': 'application/json' },
        body: isSaved ? undefined : JSON.stringify({ symbol: asset.symbol, companyName: asset.name, exchange: asset.exchange }),
      });
      const payload = await response.json() as { message?: string };
      if (!response.ok) throw new Error(payload.message || 'Não foi possível atualizar sua lista.');
      setWatch((current) => isSaved ? current.filter((item) => item !== asset.symbol) : [...current, asset.symbol]);
      setWatchMessage(isSaved ? `${asset.symbol} removida da lista sincronizada.` : `${asset.symbol} salva na sua lista sincronizada.`);
    } catch (cause) {
      setWatchMessage(cause instanceof Error ? cause.message : 'Não foi possível atualizar sua lista.');
    } finally { setWatchBusy(false); }
  };

  return <div className="global-equities">
    <section className="global-equities-hero">
      <div><span className="global-equities-kicker">KRYPTON · MERCADOS INTERNACIONAIS</span><h2>Acompanhe empresas globais</h2><p>Pesquisa, cotações de referência e comparação de ativos internacionais, incluindo ações e ETFs.</p></div>
      <div className="global-equities-hero-stat"><GlobeIcon/><strong>{assets.length || '—'}</strong><span>ativos no catálogo curado</span></div>
    </section>
    <section className="global-equities-indices panel">
      <div className="global-equities-section-head"><div><span className="global-equities-kicker">TERMÔMETRO GLOBAL</span><h3>Índices internacionais</h3></div><span>{indicesMessage}</span></div>
      {indices.length ? <div className="global-equities-index-grid">{indices.map((index) => <article key={index.symbol}><span>{index.name}</span><small>{index.region}</small><strong>{new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(index.price)} pts</strong><b className={index.changePercent == null ? 'neutral' : index.changePercent >= 0 ? 'positive' : 'negative'}>{index.changePercent == null ? 'Variação indisponível' : pct(index.changePercent)}</b></article>)}</div> : <p className="global-equities-state">{indicesMessage}</p>}
      <p className="global-equities-coverage">Cotações de referência, sujeitas a atraso e disponibilidade do provedor. Não são índices executáveis.</p>
    </section>
    {watchMessage && <p className="global-equities-watch-message" role="status">{watchMessage}</p>}
    <div className="global-equities-tabs" role="tablist" aria-label="Seções de ações globais">
      <button type="button" role="tab" aria-selected={tab === 'overview'} className={tab === 'overview' ? 'active' : ''} onClick={() => setTab('overview')}>Explorar</button>
      <button type="button" role="tab" aria-selected={tab === 'compare'} className={tab === 'compare' ? 'active' : ''} onClick={() => setTab('compare')}>Comparador <span>{compare.length}</span></button>
      <button type="button" role="tab" aria-selected={tab === 'sectors'} className={tab === 'sectors' ? 'active' : ''} onClick={() => setTab('sectors')}>Setores</button>
    </div>
    {tab === 'overview' && <div className="global-equities-layout">
      <section className="global-equities-list panel">
        <div className="global-equities-section-head"><div><span className="global-equities-kicker">UNIVERSO ACOMPANHADO</span><h3>Ativos globais</h3></div><span>{filtered.length} ativos</span></div>
        <label className="global-equities-search"><Search size={16}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar empresa, ticker ou setor"/></label>
        <div className="global-equities-sector-filter">{sectors.map((item) => <button key={item} type="button" className={sector === item ? 'active' : ''} onClick={() => setSector(item)}>{item}</button>)}</div>
        <div className="global-equities-asset-list">{filtered.map((asset) => <button type="button" key={asset.symbol} className={selected === asset.symbol ? 'selected' : ''} onClick={() => setSelected(asset.symbol)}><span className="global-equities-avatar">{asset.symbol.slice(0, 1)}</span><span className="global-equities-asset-copy"><strong>{asset.symbol}</strong><small>{asset.name}</small></span><span className="global-equities-asset-exchange">{asset.exchange}</span></button>)}</div>
        <p className="global-equities-coverage">{coverage}</p><p className="global-equities-coverage">A disponibilidade de cada ticker no aplicativo Nubank não é confirmada por este catálogo. Não confunda exposição internacional via BDR/ETF negociado na B3 com compra direta de ações no exterior.</p>
      </section>
      <section className="global-equities-detail panel">
        {loading && <p className="global-equities-state">Consultando provedor internacional…</p>}
        {error && <p className="global-equities-error" role="alert">{error}</p>}
        {quote && <>
          <div className="global-equities-detail-head"><div><span className="global-equities-kicker">{quote.exchange} · {quote.currency}</span><h3>{quote.name}</h3><p>{quote.symbol} · {assets.find((a) => a.symbol === quote.symbol)?.country}</p></div><button type="button" className="global-equities-watch" onClick={() => { const asset = assets.find((item) => item.symbol === quote.symbol); if (asset) void toggleWatch(asset); }} disabled={watchBusy} aria-pressed={watch.includes(quote.symbol)}><BookmarkPlus size={15}/>{watch.includes(quote.symbol) ? 'Observando' : 'Observar'}</button></div>
          <div className="global-equities-price"><strong>{money(quote.price, quote.currency)}</strong><span className={quote.changePercent == null ? 'neutral' : quote.changePercent >= 0 ? 'positive' : 'negative'}>{quote.changePercent == null ? 'Variação indisponível' : <>{quote.changePercent >= 0 ? <ArrowUpRight size={15}/> : <ArrowDownRight size={15}/>} {pct(quote.changePercent)}</>}</span></div>
          <div className="global-equities-chart-head"><span>Histórico de preço</span><div>{[['1mo','1M'],['3mo','3M'],['6mo','6M'],['1y','1A'],['5y','5A'],['max','Máx.']].map(([value,label]) => <button key={value} type="button" className={range === value ? 'active' : ''} onClick={() => setRange(value)}>{label}</button>)}</div></div>
          <div className="global-equities-chart">{quote.points.length ? <ResponsiveContainer width="100%" height="100%"><AreaChart data={quote.points}><defs><linearGradient id="globalEquitiesFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9270e8" stopOpacity={0.3}/><stop offset="100%" stopColor="#9270e8" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="date" tickFormatter={(v) => new Date(v).toLocaleDateString('pt-BR',{month:'short',year:'2-digit'})} minTickGap={32}/><YAxis domain={['auto','auto']} width={62} tickFormatter={(v) => compact(v)}/><Tooltip labelFormatter={(v) => date(String(v))} formatter={(v) => [money(Number(v),quote.currency),'Preço']}/><Area type="monotone" dataKey="close" stroke="#9270e8" fill="url(#globalEquitiesFill)" strokeWidth={2} dot={false}/></AreaChart></ResponsiveContainer> : <p>Histórico indisponível para o período.</p>}</div>
          <div className="global-equities-metrics"><Metric label="Fechamento anterior" value={money(quote.previousClose, quote.currency)}/><Metric label="Máxima do dia" value={money(quote.dayHigh, quote.currency)}/><Metric label="Mínima do dia" value={money(quote.dayLow, quote.currency)}/><Metric label="Volume" value={compact(quote.volume)}/><Metric label="Máxima 52 semanas" value={money(quote.fiftyTwoWeekHigh, quote.currency)}/><Metric label="Mínima 52 semanas" value={money(quote.fiftyTwoWeekLow, quote.currency)}/></div>
          <div className="global-equities-data-note"><ShieldCheck size={15}/><span>{quote.note} Fonte: <a href={quote.sourceUrl} target="_blank" rel="noreferrer">{quote.source}</a>. Referência: {date(quote.asOf)}.</span></div>
          <div className="global-equities-actions"><button type="button" onClick={() => toggleCompare(quote.symbol)}>{compare.includes(quote.symbol) ? 'Remover do comparador' : 'Adicionar ao comparador'}</button><Link href={`/investor?symbol=${encodeURIComponent(quote.symbol)}&currency=${quote.currency}&name=${encodeURIComponent(quote.name)}&price=${quote.price}`}>Registrar na carteira <Activity size={14}/></Link></div>
          <section className="global-equities-fundamentals">
            <div className="global-equities-section-head"><div><span className="global-equities-kicker">FUNDAMENTOS · SEC EDGAR</span><h4>Análise fundamentalista</h4></div><span className="global-equities-unavailable">Dados reportados</span></div>
            {fundamentalsLoading && <p className="global-equities-state">Consultando demonstrações públicas e fatos XBRL…</p>}
            {fundamentalsError && <p className="global-equities-error" role="status">{fundamentalsError}</p>}
            {fundamentals && <>
              <div className="global-equities-fundamental-grid">
                {([['Crescimento da receita',fundamentals.metrics.revenueGrowth,'%'],['Margem operacional',fundamentals.metrics.operatingMargin,'%'],['Margem líquida',fundamentals.metrics.netMargin,'%'],['ROE',fundamentals.metrics.returnOnEquity,'%'],['Passivos / patrimônio',fundamentals.metrics.debtToEquity,'x'],['P/L anual',fundamentals.metrics.priceToEarnings,'x'],['P/Vendas',fundamentals.metrics.priceToSales,'x'],['P/Valor patrimonial',fundamentals.metrics.priceToBook,'x']] as Array<[string,number|null,string]>).map(([label,value,unit]) => <Metric key={label} label={label} value={value == null ? '—' : unit === '%' ? `${value.toFixed(2)}%` : `${value.toFixed(2)}x`}/>) }
              </div>
              <div className="global-equities-financial-history"><strong>Histórico anual disponível</strong><div className="global-equities-financial-table"><table><thead><tr><th>Exercício</th><th>Receita</th><th>Lucro líquido</th><th>EPS diluído</th></tr></thead><tbody>{fundamentals.annual.revenue.map((row) => { const income=fundamentals.annual.netIncome.find((item)=>item.year===row.year); const eps=fundamentals.annual.dilutedEps.find((item)=>item.year===row.year); return <tr key={row.year}><td>{row.year}</td><td>{money(row.value,'USD')}</td><td>{income?money(income.value,'USD'):'—'}</td><td>{eps?money(eps.value,'USD'):'—'}</td></tr>; })}</tbody></table></div></div>
              <p className="global-equities-data-note">Fonte: <a href={fundamentals.sourceUrl} target="_blank" rel="noreferrer">{fundamentals.source}</a>. {fundamentals.coverage}</p>
            </>}
          </section>
        </>}
      </section>
    </div>}
    {tab === 'overview' && quote && <GlobalEquitiesResearch symbol={selected} currency={quote.currency} price={quote.price} />}
    {tab === 'compare' && <section className="global-equities-compare panel"><div className="global-equities-section-head"><div><span className="global-equities-kicker">COMPARAÇÃO</span><h3>Empresas selecionadas</h3></div><span>Até 5 ativos</span></div><div className="global-equities-compare-picks">{assets.map((asset) => <button key={asset.symbol} type="button" className={compare.includes(asset.symbol) ? 'active' : ''} onClick={() => toggleCompare(asset.symbol)}>{asset.symbol}</button>)}</div><div className="global-equities-compare-grid">{compare.map((symbol) => { const item = compareData[symbol]; return <article key={symbol}><strong>{symbol}</strong><b>{item ? money(item.price,item.currency) : 'Consultando…'}</b><span>{item ? pct(item.changePercent) : '—'}</span><small>{item?.exchange ?? 'Dados indisponíveis'}</small></article>; })}</div><p className="global-equities-coverage">Comparação inicial de preço e variação. Comparativos fundamentalistas serão liberados quando houver dados financeiros comparáveis e auditáveis.</p></section>}
    {tab === 'sectors' && <section className="global-equities-sectors">{sectors.filter((item) => item !== 'Todos').map((item) => <button key={item} type="button" className="panel" onClick={() => { setSector(item); setTab('overview'); }}><Building2 size={19}/><strong>{item}</strong><span>{assets.filter((a) => a.sector === item).length} empresas acompanhadas</span></button>)}</section>}
    <p className="global-equities-disclaimer">Dados informativos de mercado. A disponibilidade, o atraso e a cobertura variam por ativo e provedor. Este módulo não constitui recomendação de investimento.</p>
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div><span>{label}</span><strong>{value}</strong></div>; }
function GlobeIcon() { return <Activity size={17}/>; }
