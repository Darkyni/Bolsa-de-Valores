'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Activity, ArrowUpRight, BookOpen, Database, Info, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AssetKnowledgePanel } from '@/components/markets/asset-knowledge-panel';
import { AssetNewsPanel } from '@/components/markets/asset-news-panel';
import { DetailDrawer } from '@/components/ui/detail-drawer';

type AssetClass = 'equity' | 'fii' | 'crypto';
type Quote = { symbol: string; name: string; price: number; currency: string; changeAbsolute?: number; changePercent?: number; volume?: number; asOf?: string; delayedMinutes?: number; source: string; sourceUrl: string; status: 'close' | 'delayed' | 'indicative'; notes: string[] };
type Provider = { id: string; label: string; configured: boolean; status: string; note: string; coverage: string[] };
type Payload = { providers: Provider[] };
type Treasury = { symbol: string; bondType: string; indexer: string; maturityDate: string; baseDate: string; isStale: boolean; rateDescription: string; buyRate: number | null; sellRate: number | null; buyPrice: number | null; sellPrice: number | null };
type TreasuryPayload = { status: string; source: string; sourceUrl: string; requestedAt: string; results: Treasury[]; note?: string; message?: string };
type QuotePayload = { status: string; results: Quote[]; checkedAt?: string; message?: string; setup?: string; missingSymbols?: string[] };
type HistoryPayload = { status: string; symbol?: string; points: Array<{ date: string; close: number; volume: number | null }>; methodology?: string; sourceUrl?: string; message?: string };
type Props = { providerId: string; title: string; eyebrow: string; description: string; coverage: string[]; capabilities: string[]; learningTrack?: string };

const defaults: Record<AssetClass, string> = { equity: 'PETR4,VALE3,ITUB4,MGLU3', fii: 'MXRF11,HGLG11', crypto: 'BTC,ETH,SOL,XRP' };
const money = (value: number, currency: string) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency, maximumFractionDigits: currency === 'BRL' ? 2 : 4 }).format(value);
const dateTime = (value?: string) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Horário não informado';

export function MarketModule({ providerId, title, eyebrow, description, coverage, capabilities, learningTrack }: Props) {
  const assetClass: AssetClass | null = providerId === 'brapi_quotes' ? (title.toLowerCase().includes('imobiliários') ? 'fii' : 'equity') : providerId === 'crypto_market_data' ? 'crypto' : null;
  const [provider, setProvider] = useState<Provider | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [symbols, setSymbols] = useState(assetClass ? defaults[assetClass] : '');
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [checkedAt, setCheckedAt] = useState('');
  const [treasury, setTreasury] = useState<TreasuryPayload | null>(null);
  const [treasuryLoading, setTreasuryLoading] = useState(false);
  const [selectedTreasury, setSelectedTreasury] = useState('');
  const [treasuryDetailOpen, setTreasuryDetailOpen] = useState(false);
  const [history, setHistory] = useState<HistoryPayload | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const refreshStatus = useCallback(async () => {
    setLoadingStatus(true);
    try {
      const response = await fetch('/api/market-data/status', { cache: 'no-store' });
      if (!response.ok) throw new Error('status unavailable');
      const payload = await response.json() as Payload;
      setProvider(payload.providers.find((item) => item.id === providerId) ?? null);
    } catch { setProvider(null); }
    finally { setLoadingStatus(false); }
  }, [providerId]);

  const loadQuotes = useCallback(async (requested: string, silent = false) => {
    if (!assetClass) return;
    if (!silent) setLoading(true); setError('');
    try {
      const response = await fetch(`/api/market-data/quotes?class=${assetClass}&symbols=${encodeURIComponent(requested)}`, { cache: 'no-store' });
      const payload = await response.json() as QuotePayload;
      if (!response.ok) throw new Error(payload.message || 'Não foi possível consultar a fonte.');
      setQuotes(payload.results ?? []);
      setMissing(payload.missingSymbols ?? []);
      setCheckedAt(payload.checkedAt ?? '');
      if (!payload.results?.length) setError('A fonte respondeu, mas não retornou dados para esses símbolos.');
    } catch (cause) {
      setQuotes([]);
      setError(cause instanceof Error ? cause.message : 'Falha inesperada ao consultar dados.');
    } finally { if (!silent) setLoading(false); }
  }, [assetClass]);

  useEffect(() => { void refreshStatus(); }, [refreshStatus]);
  useEffect(() => { if (assetClass) void loadQuotes(defaults[assetClass]); }, [assetClass, loadQuotes]);
  // Atualização automática das cotações enquanto o módulo estiver visível.
  useEffect(() => {
    if (!assetClass) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void loadQuotes(symbols, true);
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [assetClass, loadQuotes, symbols]);

  useEffect(() => {
    if (providerId !== 'fixed_income') return;
    let active = true;
    setTreasuryLoading(true);
    fetch('/api/market-data/treasury', { cache: 'no-store' }).then(async (response) => {
      const payload = await response.json() as TreasuryPayload;
      if (!response.ok) throw new Error(payload.message || 'Consulta indisponível');
      if (active) { setTreasury(payload); setSelectedTreasury((current) => current || payload.results?.[0]?.symbol || ''); }
    }).catch((cause) => { if (active) setTreasury({ status: 'provider_unavailable', source: 'Tesouro Transparente', sourceUrl: 'https://www.tesourotransparente.gov.br/temas/divida-publica-federal/tesouro-direto', requestedAt: new Date().toISOString(), results: [], message: cause instanceof Error ? cause.message : 'Falha ao consultar títulos.' }); })
      .finally(() => { if (active) setTreasuryLoading(false); });
    return () => { active = false; };
  }, [providerId]);

  // Revalida silenciosamente as taxas do Tesouro enquanto o módulo está visível.
  useEffect(() => {
    if (providerId !== 'fixed_income') return;
    let active = true;
    const refresh = async () => {
      try {
        const response = await fetch('/api/market-data/treasury', { cache: 'no-store' });
        const payload = await response.json() as TreasuryPayload;
        if (active && response.ok) setTreasury(payload);
      } catch { /* Preserva a última resposta válida. */ }
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [providerId]);

  const loadHistory = async () => {
    if (!assetClass) return;
    const symbol = symbols.split(',').map((item) => item.trim().toUpperCase()).find(Boolean);
    if (!symbol) return;
    setHistoryLoading(true); setHistoryError(''); setHistory(null);
    try {
      const response = await fetch('/api/market-data/history?symbol=' + encodeURIComponent(symbol) + '&class=' + assetClass + '&range=3mo', { cache: 'no-store' });
      const payload = await response.json() as HistoryPayload;
      if (!response.ok) throw new Error(payload.message || 'Histórico indisponível.');
      setHistory(payload);
      if (!payload.points.length) setHistoryError('A fonte não retornou pontos históricos para este ticker.');
    } catch (cause) { setHistoryError(cause instanceof Error ? cause.message : 'Falha ao consultar histórico.'); }
    finally { setHistoryLoading(false); }
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadQuotes(symbols);
  };

  return <div className="market-module">
    {providerId === 'fixed_income' && <section className="finance-tool-panel market-live-panel">
      <div className="tool-title"><Activity size={18}/><div><span className="eyebrow">TESOURO DIRETO · DADOS PÚBLICOS</span><h2>Taxas e preços indicativos</h2></div></div>
      <p>Consulta diária das taxas e preços oficiais publicados pelo Tesouro Nacional. Os valores são da manhã e não representam cotações intradiárias.</p>
      {treasuryLoading && <p className="market-quote-message">Consultando títulos públicos…</p>}
      {!treasuryLoading && treasury?.results?.length ? <div className="market-quote-table-wrap"><table className="market-quote-table"><thead><tr><th>Título</th><th>Vencimento</th><th>Taxa compra</th><th>Taxa venda</th><th>Preço compra</th><th>Data-base</th><th>Interpretação</th></tr></thead><tbody>{treasury.results.map((item) => <tr key={item.symbol} className={selectedTreasury === item.symbol ? 'treasury-row-selected' : ''} onClick={() => { setSelectedTreasury(item.symbol); setTreasuryDetailOpen(true); }} aria-pressed={selectedTreasury === item.symbol} style={{ cursor: 'pointer' }}><td><strong>{item.bondType}</strong><small>{item.indexer}</small></td><td>{new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(item.maturityDate + 'T00:00:00Z'))}</td><td>{item.buyRate === null ? '—' : item.buyRate.toFixed(2) + '% a.a.'}</td><td>{item.sellRate === null ? '—' : item.sellRate.toFixed(2) + '% a.a.'}</td><td>{item.buyPrice === null ? '—' : money(item.buyPrice, 'BRL')}</td><td className={item.isStale ? 'negative' : ''}>{item.baseDate ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(item.baseDate + 'T00:00:00Z')) : '—'}<small>{item.isStale ? 'Desatualizada' : 'Recente'}</small></td><td><small>{item.rateDescription || 'Consulte o indexador do título.'}</small></td></tr>)}</tbody></table></div> : !treasuryLoading && <p className="market-quote-error">{treasury?.message || 'A fonte não retornou títulos para esta consulta.'}</p>}
      {treasury?.results?.length && selectedTreasury && <DetailDrawer open={treasuryDetailOpen} onClose={() => setTreasuryDetailOpen(false)} title={treasury.results.find((item) => item.symbol === selectedTreasury)?.bondType ?? selectedTreasury} subtitle={treasury.results.find((item) => item.symbol === selectedTreasury)?.indexer ?? 'Título público'} eyebrow="ANÁLISE DE RENDA FIXA"><AssetKnowledgePanel assetClass="fixed-income" symbol={selectedTreasury} name={treasury.results.find((item) => item.symbol === selectedTreasury)?.bondType ?? selectedTreasury} classification={treasury.results.find((item) => item.symbol === selectedTreasury)?.indexer ?? null}/><AssetNewsPanel assetName={selectedTreasury + " " + (treasury.results.find((item) => item.symbol === selectedTreasury)?.bondType ?? selectedTreasury)} assetSymbol={selectedTreasury} assetType="Título público" institutionName="Tesouro Nacional"/></DetailDrawer>}
      {treasury?.note && <p className="market-quote-meta">{treasury.note}</p>}
      {treasury && <p className="market-quote-source">Fonte: <a href={treasury.sourceUrl || 'https://brapi.dev/docs/tesouro-direto'} target="_blank" rel="noreferrer">{treasury.source}</a> · referência do provedor: {dateTime(treasury.requestedAt)}</p>}
    </section>}
    {assetClass && <section className="finance-tool-panel market-live-panel">
      <div className="tool-title"><Activity size={18}/><div><span className="eyebrow">CONSULTA DE MERCADO · FONTE EXTERNA</span><h2>Cotações e acompanhamento</h2></div></div>
      <p>Pesquise tickers e consulte os últimos dados retornados pelo provedor. A atualização é sob demanda e pode estar atrasada ou representar o último fechamento.</p>
      <form className="market-quote-search" onSubmit={submit}>
        <label htmlFor={`symbols-${providerId}`}>Ativos (separados por vírgula)</label>
        <div><input id={`symbols-${providerId}`} value={symbols} onChange={(event) => setSymbols(event.target.value.toUpperCase())} placeholder={assetClass === 'crypto' ? 'BTC,ETH,SOL' : assetClass === 'fii' ? 'MXRF11,HGLG11' : 'PETR4,VALE3,ITUB4'} maxLength={120}/><button type="submit" disabled={loading || !symbols.trim()}><Search size={15}/> Consultar</button><button className="icon-button" type="button" onClick={() => void loadQuotes(symbols)} disabled={loading} aria-label="Atualizar cotações"><RefreshCw size={15}/></button></div>
      </form>
      {loading && <p className="market-quote-message">Consultando fonte…</p>}
      {error && <p className="market-quote-error" role="alert">{error}{assetClass === 'crypto' ? ' Verifique a disponibilidade da fonte e tente novamente.' : ' As fontes gratuitas podem ter cobertura limitada; tente novamente mais tarde.'}</p>}
      {quotes.length > 0 && <div className="market-quote-table-wrap"><table className="market-quote-table"><thead><tr><th>Ativo</th><th>Último preço</th><th>Variação</th><th>Volume</th><th>Referência</th></tr></thead><tbody>{quotes.map((quote) => <tr key={quote.symbol}><td><strong>{quote.symbol}</strong><small>{quote.name}</small></td><td>{money(quote.price, quote.currency)}</td><td className={quote.changePercent === undefined ? '' : quote.changePercent >= 0 ? 'positive' : 'negative'}>{quote.changePercent === undefined ? '—' : `${quote.changePercent >= 0 ? '+' : ''}${quote.changePercent.toFixed(2)}%`}</td><td>{quote.volume === undefined ? '—' : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 2 }).format(quote.volume)}</td><td>{dateTime(quote.asOf || checkedAt)}<small>{quote.status === 'indicative' ? 'Consulta no provedor' : quote.status === 'delayed' ? 'Atraso aproximado ' + (quote.delayedMinutes ?? 30) + ' min' : 'Última referência'}</small></td></tr>)}</tbody></table></div>}
      {missing.length > 0 && <p className="market-quote-message">Sem retorno para: {missing.join(', ')}.</p>}
      {assetClass && <div className="market-history-block">
        <div className="market-history-heading"><div><span className="eyebrow">SÉRIE HISTÓRICA · 3 MESES</span><h3>Variação do preço ajustado</h3></div><button type="button" onClick={loadHistory} disabled={historyLoading || !symbols.trim()}><Activity size={15}/>{historyLoading ? 'Carregando…' : 'Carregar gráfico'}</button></div>
        {historyError && <p className="market-quote-error">{historyError}</p>}
        {history?.points?.length ? <div className="market-history-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={history.points} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}><defs><linearGradient id="marketHistoryFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6686a0" stopOpacity={0.25}/><stop offset="95%" stopColor="#6686a0" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" stroke="#e9eef2"/><XAxis dataKey="date" tick={{ fontSize: 9, fill: '#84909b' }} minTickGap={28}/><YAxis domain={['auto','auto']} tick={{ fontSize: 9, fill: '#84909b' }} width={55}/><Tooltip formatter={(value) => [Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 2 }), 'Preço ajustado']} labelFormatter={(label) => 'Data: ' + label}/><Area type="monotone" dataKey="close" stroke="#6686a0" strokeWidth={2} fill="url(#marketHistoryFill)" dot={false} activeDot={{ r: 3 }}/></AreaChart></ResponsiveContainer></div> : <p className="market-quote-message">Carregue o gráfico para consultar o histórico do primeiro ticker informado.</p>}
        {history?.methodology && <p className="market-quote-meta">{history.methodology} <a href={history.sourceUrl} target="_blank" rel="noreferrer">Documentação da fonte</a>.</p>}
      </div>}

      {checkedAt && <p className="market-quote-meta">Consulta realizada em {dateTime(checkedAt)}. Fonte e referência individual exibidas por ativo.</p>}
      {quotes.map((quote) => <p className="market-quote-source" key={`source-${quote.symbol}`}>Fonte: <a href={quote.sourceUrl} target="_blank" rel="noreferrer">{quote.source}</a>{quote.source === 'Kraken Spot' ? ' · Mercado da exchange Kraken' : ''} · {quote.notes.join(' ')}</p>)}
    </section>}
    <section className="market-module-status">
      <div className="market-module-status-icon"><Database size={20}/></div>
      <div className="market-module-status-copy"><span className="eyebrow">{eyebrow} · STATUS DA INTEGRAÇÃO</span><h2>{title}</h2><p>{description}</p><strong>{providerId === 'fixed_income' ? treasuryLoading ? 'Verificando arquivo oficial do Tesouro…' : treasury?.results?.length ? 'Consulta validada · títulos recebidos' : treasury?.status === 'provider_unavailable' ? 'Falha ao consultar o Tesouro Direto' : 'Aguardando validação da consulta' : loadingStatus ? 'Consultando fontes…' : provider?.configured ? 'Integração disponível · consulta não verificada' : assetClass ? 'Consulta alternativa habilitada' : 'Fonte ainda não conectada'}</strong><p>{provider?.note || (assetClass ? 'Cotações alternativas são consultadas diretamente pelo servidor; recursos adicionais dependem da cobertura e dos limites das fontes gratuitas.' : 'A fonte correspondente não possui configuração cadastrada.')}{providerId === 'fixed_income' && !treasuryLoading && treasury?.results?.length ? ` Consulta realizada: ${treasury.results.length} títulos recebidos; data-base ${treasury.results[0]?.baseDate ?? 'não informada'}.` : ''}{providerId === 'fixed_income' && treasury?.status === 'provider_unavailable' ? ` Detalhe: ${treasury.message || 'fonte indisponível'}` : ''}</p></div>
      <span className={assetClass ? 'market-module-badge pending' : 'market-module-badge'}>{assetClass ? 'Fonte alternativa' : 'Pendente'}</span>
    </section>
    <div className="market-module-grid">
      <section className="finance-tool-panel"><div className="tool-title"><Activity size={18}/><div><span className="eyebrow">COBERTURA</span><h2>O que esta área acompanha</h2></div></div><ul className="market-module-list">{coverage.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <section className="finance-tool-panel"><div className="tool-title"><ShieldCheck size={18}/><div><span className="eyebrow">ANÁLISE E CONTROLES</span><h2>Funcionalidades do módulo</h2></div></div><ul className="market-module-list">{capabilities.map((item) => <li key={item}>{item}</li>)}</ul></section>
    </div>
    <div className="market-module-notice"><Info size={17}/><p>Dados de mercado são informativos. Não representam preço de execução nem recomendação. Cotações, atraso, cobertura e licença variam por provedor; valide a data e a fonte antes de usar qualquer informação.</p></div>
    <div className="market-module-actions"><Link href="/data-sources">Consultar fontes e integrações <ArrowUpRight size={14}/></Link><Link href="/analysis-lab">Abrir laboratório de análise <ArrowUpRight size={14}/></Link>{learningTrack && <Link href="/academy"><BookOpen size={14}/> Estudar na academia <ArrowUpRight size={14}/></Link>}</div>
  </div>;
}
