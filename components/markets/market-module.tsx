'use client';

import Link from 'next/link';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Activity, ArrowUpRight, BookOpen, Database, Info, RefreshCw, Search, ShieldCheck } from 'lucide-react';

type AssetClass = 'equity' | 'fii' | 'crypto';
type Quote = { symbol: string; name: string; price: number; currency: string; changeAbsolute?: number; changePercent?: number; volume?: number; asOf?: string; source: string; sourceUrl: string; status: 'close' | 'delayed' | 'indicative'; notes: string[] };
type Provider = { id: string; label: string; configured: boolean; status: string; note: string; coverage: string[] };
type Payload = { providers: Provider[] };\ntype Treasury = { symbol: string; bondType: string; indexer: string; maturityDate: string; baseDate: string; buyRate: number | null; sellRate: number | null; buyPrice: number | null; sellPrice: number | null };\ntype TreasuryPayload = { status: string; source: string; sourceUrl: string; requestedAt: string; results: Treasury[]; note?: string; message?: string };
type QuotePayload = { status: string; results: Quote[]; checkedAt?: string; message?: string; setup?: string; missingSymbols?: string[] };
type Props = { providerId: string; title: string; eyebrow: string; description: string; coverage: string[]; capabilities: string[]; learningTrack?: string };

const defaults: Record<AssetClass, string> = { equity: 'PETR4,VALE3,ITUB4,MGLU3', fii: 'MXRF11,HGLG11', crypto: 'BTC,ETH,SOL,XRP' };
const money = (value: number, currency: string) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency, maximumFractionDigits: currency === 'BRL' ? 2 : 4 }).format(value);
const dateTime = (value?: string) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Horário não informado';

export function MarketModule({ providerId, title, eyebrow, description, coverage, capabilities, learningTrack }: Props) {
  const assetClass: AssetClass | null = providerId === 'b3_market_data' ? (eyebrow === 'B3' && title.toLowerCase().includes('imobiliários') ? 'fii' : 'equity') : providerId === 'crypto_market_data' ? 'crypto' : null;
  const [provider, setProvider] = useState<Provider | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);
  const [symbols, setSymbols] = useState(assetClass ? defaults[assetClass] : '');
  const [loading, setLoading] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [error, setError] = useState('');
  const [missing, setMissing] = useState<string[]>([]);
  const [checkedAt, setCheckedAt] = useState('');\n  const [treasury, setTreasury] = useState<TreasuryPayload | null>(null);\n  const [treasuryLoading, setTreasuryLoading] = useState(false);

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

  const loadQuotes = useCallback(async (requested: string) => {
    if (!assetClass) return;
    setLoading(true); setError('');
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
    } finally { setLoading(false); }
  }, [assetClass]);

  useEffect(() => { void refreshStatus(); }, [refreshStatus]);
  useEffect(() => { if (assetClass) void loadQuotes(defaults[assetClass]); }, [assetClass, loadQuotes]);\n  useEffect(() => {\n    if (providerId !== 'fixed_income') return;\n    let active = true;\n    setTreasuryLoading(true);\n    fetch('/api/market-data/treasury', { cache: 'no-store' }).then(async (response) => {\n      const payload = await response.json() as TreasuryPayload;\n      if (!response.ok) throw new Error(payload.message || 'Consulta indisponível');\n      if (active) setTreasury(payload);\n    }).catch((cause) => { if (active) setTreasury({ status: 'provider_unavailable', source: 'brapi.dev', sourceUrl: 'https://brapi.dev/docs/tesouro-direto', requestedAt: new Date().toISOString(), results: [], message: cause instanceof Error ? cause.message : 'Falha ao consultar títulos.' }); })\n      .finally(() => { if (active) setTreasuryLoading(false); });\n    return () => { active = false; };\n  }, [providerId]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void loadQuotes(symbols);
  };

  return <div className="market-module">
    {providerId === 'fixed_income' && <section className="finance-tool-panel market-live-panel">
      <div className="tool-title"><Activity size={18}/><div><span className="eyebrow">TESOURO DIRETO · DADOS PÚBLICOS</span><h2>Taxas e preços indicativos</h2></div></div>
      <p>Consulta diária de títulos públicos disponíveis na amostra gratuita do provedor. Os valores são indicativos e variam com as condições de mercado.</p>
      {treasuryLoading && <p className="market-quote-message">Consultando títulos públicos…</p>}
      {!treasuryLoading && treasury?.results?.length ? <div className="market-quote-table-wrap"><table className="market-quote-table"><thead><tr><th>Título</th><th>Vencimento</th><th>Taxa compra</th><th>Taxa venda</th><th>Preço compra</th></tr></thead><tbody>{treasury.results.map((item) => <tr key={item.symbol}><td><strong>{item.bondType}</strong><small>{item.indexer}</small></td><td>{item.maturityDate}</td><td>{item.buyRate === null ? '—' : item.buyRate.toFixed(2) + '% a.a.'}</td><td>{item.sellRate === null ? '—' : item.sellRate.toFixed(2) + '% a.a.'}</td><td>{item.buyPrice === null ? '—' : money(item.buyPrice, 'BRL')}</td></tr>)}</tbody></table></div> : !treasuryLoading && <p className="market-quote-error">{treasury?.message || 'A fonte não retornou títulos para esta consulta.'}</p>}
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
      {error && <p className="market-quote-error" role="alert">{error}{assetClass === 'crypto' ? ' Verifique a disponibilidade da fonte e tente novamente.' : ' Para ampliar a cobertura, configure a chave gratuita da brapi.'}</p>}
      {quotes.length > 0 && <div className="market-quote-table-wrap"><table className="market-quote-table"><thead><tr><th>Ativo</th><th>Último preço</th><th>Variação</th><th>Volume</th><th>Referência</th></tr></thead><tbody>{quotes.map((quote) => <tr key={quote.symbol}><td><strong>{quote.symbol}</strong><small>{quote.name}</small></td><td>{money(quote.price, quote.currency)}</td><td className={quote.changePercent === undefined ? '' : quote.changePercent >= 0 ? 'positive' : 'negative'}>{quote.changePercent === undefined ? '—' : `${quote.changePercent >= 0 ? '+' : ''}${quote.changePercent.toFixed(2)}%`}</td><td>{quote.volume === undefined ? '—' : new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 2 }).format(quote.volume)}</td><td>{dateTime(quote.asOf)}<small>{quote.status === 'indicative' ? 'Preço indicativo' : 'Última referência'}</small></td></tr>)}</tbody></table></div>}
      {missing.length > 0 && <p className="market-quote-message">Sem retorno para: {missing.join(', ')}.</p>}
      {checkedAt && <p className="market-quote-meta">Consulta realizada em {dateTime(checkedAt)}. Fonte e referência individual exibidas por ativo.</p>}
      {quotes.map((quote) => <p className="market-quote-source" key={`source-${quote.symbol}`}>Fonte: <a href={quote.sourceUrl} target="_blank" rel="noreferrer">{quote.source}</a>{quote.source === 'Kraken Spot' ? ' · Mercado da exchange Kraken' : ''} · {quote.notes.join(' ')}</p>)}
    </section>}
    <section className="market-module-status">
      <div className="market-module-status-icon"><Database size={20}/></div>
      <div className="market-module-status-copy"><span className="eyebrow">{eyebrow} · STATUS DA INTEGRAÇÃO</span><h2>{title}</h2><p>{description}</p><strong>{loadingStatus ? 'Consultando fontes…' : provider?.configured ? 'Configuração detectada · não verificada' : assetClass ? 'Consulta alternativa habilitada' : 'Fonte ainda não conectada'}</strong><p>{provider?.note || (assetClass ? 'Cotações alternativas são consultadas diretamente pelo servidor; recursos adicionais dependem das credenciais e limites de cada fonte.' : 'A fonte correspondente não possui configuração cadastrada.')}</p></div>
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
