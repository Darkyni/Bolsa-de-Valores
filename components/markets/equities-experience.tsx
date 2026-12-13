'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, ArrowDownRight, ArrowUpRight, BarChart3, Clock3, RefreshCw, Search, BookmarkPlus } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { addFinanceWatchItem } from '@/lib/watchlist/client';
import { AssetKnowledgePanel } from '@/components/markets/asset-knowledge-panel';
import { DividendPanel } from '@/components/markets/dividend-panel';
import { AssetNewsPanel } from '@/components/markets/asset-news-panel';
import { DetailDrawer } from '@/components/ui/detail-drawer';
import { QuantitativeAnalysisPanel } from '@/components/markets/quantitative-analysis-panel';
import { EquityRotor } from '@/components/markets/equity-rotor';

type Equity = {
  symbol: string;
  name: string;
  close: number | null;
  changePercent: number | null;
  changeAbsolute: number | null;
  volume: number | null;
  marketCap: number | null;
  sector: string | null;
  subsector: string | null;
  subType: string | null;
  logo: string | null;
};
type CatalogPayload = {
  status: string;
  assets: Equity[];
  count: number;
  totalCount: number;
  availableSectors: string[];
  requestedAt?: string;
  message?: string;
  source?: string;
  sourceUrl?: string;
  methodology?: string;
  coverage?: string;
};
type Quote = {
  symbol: string;
  name: string;
  price: number;
  currency: string;
  changeAbsolute?: number;
  changePercent?: number;
  volume?: number;
  asOf?: string;
  delayedMinutes?: number;
  source: string;
  sourceUrl: string;
  status: 'close' | 'delayed' | 'indicative';
  notes: string[];
};
type QuotePayload = { results?: Quote[]; message?: string; checkedAt?: string };
type HistoryPoint = { date: string; close: number; volume: number | null };
type HistoryPayload = { points: HistoryPoint[]; source?: string; sourceUrl?: string; requestedAt?: string; methodology?: string; message?: string };

const currency = (value: number | null | undefined) => value === null || value === undefined || !Number.isFinite(value)
  ? '—'
  : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(value);
const compact = (value: number | null | undefined) => value === null || value === undefined
  ? '—'
  : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
const percent = (value: number | null | undefined) => value === null || value === undefined
  ? '—'
  : `${value > 0 ? '+' : ''}${value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const dateTime = (value?: string) => value
  ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
  : 'Data não informada';

export function EquitiesExperience() {
  const [catalog, setCatalog] = useState<Equity[]>([]);
  const [sectors, setSectors] = useState<string[]>([]);
  const [catalogDate, setCatalogDate] = useState('');
  const [catalogSource, setCatalogSource] = useState('brapi.dev');
  const [catalogSourceUrl, setCatalogSourceUrl] = useState('https://brapi.dev/docs/acoes/list');
  const [totalCount, setTotalCount] = useState(0);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState('');
  const [search, setSearch] = useState('');
  const [sector, setSector] = useState('all');
  const [sort, setSort] = useState('volume');
  const [selectedSymbol, setSelectedSymbol] = useState('');
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailTab, setDetailTab] = useState<'overview' | 'dividends' | 'fundamentals' | 'intelligence' | 'analysis'>('overview');
  const [selectedQuote, setSelectedQuote] = useState<Quote | null>(null);
  const [history, setHistory] = useState<HistoryPoint[]>([]);
  const [historySource, setHistorySource] = useState('');
  const [historyMethodology, setHistoryMethodology] = useState('');
  const [historyError, setHistoryError] = useState('');
  const [quoteError, setQuoteError] = useState('');
  const [detailLoading, setDetailLoading] = useState(false);
  const [historyRange, setHistoryRange] = useState<'1mo' | '3mo'>('3mo');
  const [lastDetailUpdate, setLastDetailUpdate] = useState('');
  const [watchMessage, setWatchMessage] = useState('');

  const loadCatalog = useCallback(async (silent = false) => {
    if (!silent) setLoadingCatalog(true);
    setCatalogError('');
    try {
      const response = await fetch('/api/market-data/equities?limit=2000&sortBy=volume&sortOrder=desc', { cache: 'no-store' });
      const payload = await response.json() as CatalogPayload;
      if (!response.ok) throw new Error(payload.message || 'Não foi possível carregar as ações.');
      setCatalog(payload.assets ?? []);
      setSectors(payload.availableSectors ?? []);
      setCatalogDate(payload.requestedAt ?? '');
      setCatalogSource(payload.source ?? 'brapi.dev');
      setCatalogSourceUrl(payload.sourceUrl ?? 'https://brapi.dev/docs/acoes/list');
      setTotalCount(payload.totalCount ?? payload.assets?.length ?? 0);
      if (!payload.assets?.length) setCatalogError('A fonte não retornou ações para exibição.');
      if (payload.assets?.length) setSelectedSymbol((current) => current && payload.assets.some((item) => item.symbol === current) ? current : payload.assets[0].symbol);
    } catch (cause) {
      setCatalogError(cause instanceof Error ? cause.message : 'Falha ao consultar o catálogo.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => { void loadCatalog(); }, [loadCatalog]);

  // Permite abrir diretamente a ação escolhida no painel geral.
  const openedFromDashboard = useRef(false);
  useEffect(() => {
    if (openedFromDashboard.current || !catalog.length || typeof window === 'undefined') return;
    const requestedSymbol = new URLSearchParams(window.location.search).get('symbol')?.trim().toUpperCase();
    if (!requestedSymbol) return;
    const exists = catalog.some((item) => item.symbol === requestedSymbol);
    if (exists) {
      openedFromDashboard.current = true;
      setSelectedSymbol(requestedSymbol);
      setDetailOpen(true);
    }
  }, [catalog]);

  // Revalida a lista enquanto a tela estiver aberta; a API e o provedor usam cache de 60s.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadCatalog(true);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [loadCatalog]);

  // Atualiza a cotação selecionada sem recarregar o histórico a cada minuto.
  useEffect(() => {
    if (!selectedSymbol || !detailOpen) return;
    let active = true;
    const refreshQuote = async () => {
      try {
        const response = await fetch('/api/market-data/quotes?class=equity&symbols=' + encodeURIComponent(selectedSymbol), { cache: 'no-store' });
        const payload = await response.json() as QuotePayload;
        if (active && response.ok && payload.results?.[0]) {
          setSelectedQuote(payload.results[0]);
          setLastDetailUpdate(payload.checkedAt ?? new Date().toISOString());
        }
      } catch { /* Preserva o último valor válido sem apagar a cotação exibida. */ }
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshQuote();
    }, 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [selectedSymbol, detailOpen]);

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR');
    const rows = catalog.filter((item) => {
      const matchesSearch = !term || item.symbol.toLocaleLowerCase('pt-BR').includes(term)
        || item.name.toLocaleLowerCase('pt-BR').includes(term);
      const matchesSector = sector === 'all' || item.sector === sector;
      return matchesSearch && matchesSector;
    });
    return rows.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name, 'pt-BR');
      if (sort === 'close') return (b.close ?? -Infinity) - (a.close ?? -Infinity);
      if (sort === 'change') return (b.changePercent ?? -Infinity) - (a.changePercent ?? -Infinity);
      if (sort === 'marketCap') return (b.marketCap ?? -Infinity) - (a.marketCap ?? -Infinity);
      return (b.volume ?? -Infinity) - (a.volume ?? -Infinity);
    });
  }, [catalog, search, sector, sort]);

  const selected = useMemo(() => catalog.find((item) => item.symbol === selectedSymbol) ?? null, [catalog, selectedSymbol]);

  const loadSelectedData = useCallback(async (symbol: string, range: '1mo' | '3mo') => {
    if (!symbol) return;
    setDetailLoading(true);
    setQuoteError('');
    setHistoryError('');
    setHistory([]);
    setSelectedQuote(null);
    const quoteRequest = fetch('/api/market-data/quotes?class=equity&symbols=' + encodeURIComponent(symbol), { cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json() as QuotePayload;
        if (!response.ok) throw new Error(payload.message || 'Cotação individual indisponível.');
        setSelectedQuote(payload.results?.[0] ?? null);
        if (!payload.results?.length) setQuoteError('A fonte não retornou cotação individual. Exibindo o último fechamento da lista.');
      })
      .catch((cause) => setQuoteError(cause instanceof Error ? cause.message : 'Cotação individual indisponível.'));
    const historyRequest = fetch('/api/market-data/history?symbol=' + encodeURIComponent(symbol) + '&class=equity&range=' + range, { cache: 'no-store' })
      .then(async (response) => {
        const payload = await response.json() as HistoryPayload;
        if (!response.ok) throw new Error(payload.message || 'Histórico indisponível.');
        setHistory(payload.points ?? []);
        setHistorySource(payload.source ?? 'brapi.dev');
        setHistoryMethodology(payload.methodology ?? '');
        if (!payload.points?.length) setHistoryError('Não há pontos históricos disponíveis para este ticker.');
      })
      .catch((cause) => setHistoryError(cause instanceof Error ? cause.message : 'Histórico indisponível.'));
    await Promise.all([quoteRequest, historyRequest]);
    setLastDetailUpdate(new Date().toISOString());
    setDetailLoading(false);
  }, []);

  useEffect(() => {
    if (selectedSymbol && detailOpen) void loadSelectedData(selectedSymbol, historyRange);
  }, [selectedSymbol, historyRange, loadSelectedData, detailOpen]);

  const displayedPrice = selectedQuote?.price ?? selected?.close ?? null;
  const displayedChange = selectedQuote?.changePercent ?? selected?.changePercent ?? null;
  const displayedVolume = selectedQuote?.volume ?? selected?.volume ?? null;
  const changePositive = displayedChange === null || displayedChange === 0 ? null : displayedChange > 0;

  return (
    <div className="equities-experience">
      <section className="equities-overview">
        <div className="equities-overview-copy">
          <span className="equities-kicker">MERCADO BRASILEIRO · B3</span>
          <h2>Mercado de ações</h2>
          <p>Acompanhe o mercado inteiro em uma tela. Escolha uma empresa para abrir cotação e histórico.</p>
        </div>
        <div className="equities-overview-stat">
          <strong>{loadingCatalog ? '…' : new Intl.NumberFormat('pt-BR').format(totalCount)}</strong>
          <span>ativos no catálogo</span>
        </div>
      </section>

      <EquityRotor assets={filtered} selectedSymbol={selectedSymbol} loading={loadingCatalog} onNavigate={(symbol) => setSelectedSymbol(symbol)} onOpenDetails={(symbol) => { setDetailTab('overview'); setSelectedSymbol(symbol); setDetailOpen(true); }} />

      <section className="equities-workspace">
        <div className="equities-list-column">
          <div className="equities-list-heading">
            <div>
              <span className="equities-kicker">LISTA DE ATIVOS</span>
              <h3>Todas as ações</h3>
              <p>{filtered.length.toLocaleString('pt-BR')} resultados {search || sector !== 'all' ? 'com os filtros atuais' : 'disponíveis para consulta'}</p>
            </div>
            <button className="equities-refresh" type="button" onClick={() => void loadCatalog()} disabled={loadingCatalog} aria-label="Atualizar lista de ações">
              <RefreshCw size={15} className={loadingCatalog ? 'equities-spin' : ''}/>
              <span>Atualizar</span>
            </button>
          </div>

          <div className="equities-filters">
            <label className="equities-search">
              <Search size={16}/>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar empresa ou ticker" aria-label="Buscar empresa ou ticker"/>
              {search && <button type="button" onClick={() => setSearch('')} aria-label="Limpar busca">×</button>}
            </label>
            <div className="equities-filter-row">
              <label>
                <span>Setor</span>
                <select value={sector} onChange={(event) => setSector(event.target.value)}>
                  <option value="all">Todos os setores</option>
                  {sectors.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              </label>
              <label>
                <span>Ordenar por</span>
                <select value={sort} onChange={(event) => setSort(event.target.value)}>
                  <option value="volume">Maior volume</option>
                  <option value="change">Maior variação</option>
                  <option value="marketCap">Valor de mercado</option>
                  <option value="close">Preço</option>
                  <option value="name">Nome A–Z</option>
                </select>
              </label>
            </div>
          </div>

          {catalogError && <div className="equities-error" role="alert">{catalogError}<button type="button" onClick={() => void loadCatalog()}>Tentar novamente</button></div>}
          {loadingCatalog && <div className="equities-list-state"><RefreshCw size={18} className="equities-spin"/> Carregando catálogo de ações da B3…</div>}
          {!loadingCatalog && !catalogError && filtered.length === 0 && <div className="equities-list-state">Nenhuma ação encontrada. Tente outro ticker, empresa ou setor.</div>}

          {!loadingCatalog && filtered.length > 0 && (
            <div className="equities-scroll" role="list" aria-label="Lista de ações brasileiras">
              <div className="equities-row equities-table-head" aria-hidden="true">
                <span>Empresa</span><span>Último preço</span><span>Variação</span>
              </div>
              {filtered.map((item) => {
                const active = selectedSymbol === item.symbol;
                const rowPrice = active && selectedQuote ? selectedQuote.price : item.close;
                const rowChange = active && selectedQuote?.changePercent !== undefined ? selectedQuote.changePercent : item.changePercent;
                const positive = rowChange === null ? null : rowChange >= 0;
                return (
                  <button type="button" key={item.symbol} className={'equities-row equities-stock-row' + (active ? ' active' : '')} onClick={() => { setDetailTab('overview'); setSelectedSymbol(item.symbol); setDetailOpen(true); }} aria-pressed={active}>
                    <span className="equities-company">
                      <span className="equities-symbol">{item.symbol.slice(0, 4)}</span>
                      <span className="equities-company-text"><strong>{item.symbol}</strong><small>{item.name}</small></span>
                    </span>
                    <strong className="equities-row-price">{currency(rowPrice)}</strong>
                    <span className={'equities-row-change ' + (positive === null ? 'neutral' : positive ? 'positive' : 'negative')}>{percent(rowChange)}</span>
                  </button>
                );
              })}
            </div>
          )}
          <div className="equities-list-foot">
            <span><Clock3 size={12}/> Referência da lista: {dateTime(catalogDate)}</span>
            <span>Role a lista para visualizar os ativos</span>
          </div>
        </div>

        <DetailDrawer open={detailOpen && !!selected} onClose={() => setDetailOpen(false)} title={selected?.symbol ?? "Detalhes da ação"} subtitle={selected?.name} eyebrow="ANÁLISE DO ATIVO"><div className="equities-detail-column">
          <section className="equities-selected-card">
            <div className="equities-selected-top">
              <div>
                <span className="equities-kicker">ATIVO SELECIONADO</span>
                <h3>{selected?.symbol ?? 'Selecione uma ação'}</h3>
                <p>{selected?.name ?? 'Os detalhes aparecerão aqui.'}</p>
              </div>
              <span className="equities-selected-icon"><BarChart3 size={19}/></span>
            </div>
            {selected && <>
              <button type="button" className="listed-watch-button" onClick={() => { const result = addFinanceWatchItem(selected.symbol, selected.name, 'Ação'); setWatchMessage(result.message); }}><BookmarkPlus size={14}/> Adicionar à observação</button>
              {watchMessage && <p className="equities-chart-note" role="status">{watchMessage}</p>}
              <div className="equities-selected-price">{currency(displayedPrice)}</div>
              <div className={'equities-selected-change ' + (changePositive === null ? 'neutral' : changePositive ? 'positive' : 'negative')}>
                {changePositive === false ? <ArrowDownRight size={15}/> : <ArrowUpRight size={15}/>}
                {percent(displayedChange)} <span>no último pregão informado</span>
              </div>
              <div className="equities-selected-metrics">
                <div><span>Volume negociado</span><strong>{compact(displayedVolume)}</strong></div>
                <div><span>Valor de mercado</span><strong>{currency(selected.marketCap)}</strong></div>
                <div><span>Setor</span><strong>{selected.sector || '—'}</strong></div>
              </div>
              {quoteError && <p className="equities-subtle-error">{quoteError}</p>}
              <div className="equities-quote-meta">
                {selectedQuote ? `Consulta individual · ${selectedQuote.source} · ${selectedQuote.status === 'delayed' ? 'atrasada' : 'referência'} · referência do provedor ${dateTime(selectedQuote.asOf)}` : 'Último preço individual consultado ou último fechamento disponível'}
                {lastDetailUpdate ? ' · Atualizado ' + dateTime(lastDetailUpdate) : ''}
              </div>
            </>}
          </section>

          {selected && <nav className="asset-detail-tabs" role="tablist" aria-label="Seções da análise do ativo">
            <button type="button" role="tab" aria-selected={detailTab === 'overview'} className={detailTab === 'overview' ? 'active' : ''} onClick={() => setDetailTab('overview')}>Visão geral</button>
            <button type="button" role="tab" aria-selected={detailTab === 'dividends'} className={detailTab === 'dividends' ? 'active' : ''} onClick={() => setDetailTab('dividends')}>Proventos</button>
            <button type="button" role="tab" aria-selected={detailTab === 'fundamentals'} className={detailTab === 'fundamentals' ? 'active' : ''} onClick={() => setDetailTab('fundamentals')}>Fundamentos</button>
            <button type="button" role="tab" aria-selected={detailTab === 'intelligence'} className={detailTab === 'intelligence' ? 'active' : ''} onClick={() => setDetailTab('intelligence')}>Inteligência</button>
            <button type="button" role="tab" aria-selected={detailTab === 'analysis'} className={detailTab === 'analysis' ? 'active' : ''} onClick={() => setDetailTab('analysis')}>Análise de Dados</button>
          </nav>}
          {detailTab === 'overview' && <>
          <section className="equities-chart-card">
            <div className="equities-chart-heading">
              <div><span className="equities-kicker">EVOLUÇÃO DO PREÇO</span><h3>Histórico da ação</h3></div>
              <div className="equities-periods">
                <button type="button" className={historyRange === '1mo' ? 'active' : ''} onClick={() => setHistoryRange('1mo')}>1M</button>
                <button type="button" className={historyRange === '3mo' ? 'active' : ''} onClick={() => setHistoryRange('3mo')}>3M</button>
              </div>
            </div>
            {detailLoading && history.length === 0 && <div className="equities-chart-state"><RefreshCw size={17} className="equities-spin"/> Consultando histórico…</div>}
            {!detailLoading && historyError && <div className="equities-chart-state">{historyError}</div>}
            {history.length > 0 && <div className="equities-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history} margin={{ top: 12, right: 8, left: 0, bottom: 0 }}>
                  <defs><linearGradient id="equitiesChartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#688ba5" stopOpacity={0.24}/><stop offset="95%" stopColor="#688ba5" stopOpacity={0.02}/></linearGradient></defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#edf0f3"/>
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#7d8996' }} tickFormatter={(value) => new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'short'}).format(new Date(String(value)+'T12:00:00'))} minTickGap={24} interval="preserveStartEnd" axisLine={{stroke:'#cbd3db'}} tickLine={{stroke:'#cbd3db'}} height={34}/>
                  <YAxis domain={['auto','auto']} tick={{ fontSize: 10, fill: '#7d8996' }} width={62} tickFormatter={(value)=>currency(Number(value))} axisLine={false} tickLine={false}/>
                  <Tooltip formatter={(value) => [currency(Number(value)), 'Preço de fechamento']} labelFormatter={(label) => 'Pregão: ' + new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'long',year:'numeric'}).format(new Date(String(label)+'T12:00:00')) + ' · Série diária (a fonte não fornece horário intradiário)'}/>
                  <Area type="monotone" dataKey="close" stroke="#5d7f9b" strokeWidth={2} fill="url(#equitiesChartFill)" dot={false} activeDot={{ r: 3 }}/>
                </AreaChart>
              </ResponsiveContainer>
            </div>}
            {historyMethodology && <p className="equities-chart-note">{historyMethodology}</p>}
            {historySource && <p className="equities-chart-source">Fonte do histórico: {historySource}. Série diária: cada ponto representa o fechamento do pregão, não uma cotação minuto a minuto.</p>}
          </section>
          </>}
          {selected && detailTab === 'dividends' && <DividendPanel symbol={selected.symbol} assetClass="equity" price={displayedPrice}/>}
          {selected && detailTab === 'fundamentals' && <AssetKnowledgePanel assetClass="equity" symbol={selected.symbol} name={selected.name} sector={selected.sector} classification={selected.subsector}/>}
          {selected && detailTab === 'intelligence' && <AssetNewsPanel assetName={selected.symbol + " " + selected.name} assetSymbol={selected.symbol} assetType="Ação" institutionName={selected.name}/>}
          {selected && detailTab === 'analysis' && <QuantitativeAnalysisPanel symbol={selected.symbol} assetClass="equity" currency="BRL"/>}
          <div className="equities-data-note"><Activity size={15}/><p>Dados para acompanhamento, não para execução de ordens. A lista mostra o último fechamento publicado; a consulta individual pode ter atraso do provedor. Confirme fonte e horário antes de tomar decisões.</p></div>
        </div></DetailDrawer>
      </section>
      <p className="equities-source-line">Fonte: <a href={catalogSourceUrl} target="_blank" rel="noreferrer">{catalogSource}</a>. {totalCount.toLocaleString('pt-BR')} ativos retornados pelo catálogo; cobertura e classificação dependem do provedor.</p>
    </div>
  );
}
