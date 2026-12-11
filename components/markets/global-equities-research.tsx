'use client';

import { useEffect, useMemo, useState } from 'react';
import { Activity, BookOpen, CalendarDays, ExternalLink, Newspaper, RefreshCw, TrendingUp, BrainCircuit } from 'lucide-react';
import { QuantitativeAnalysisPanel } from '@/components/markets/quantitative-analysis-panel';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type ResearchTab = 'intelligence'|'history'|'dividends'|'fundamentals'|'financial'|'quantitative';
type Props = { symbol: string; currency: string; price: number; fxRate: number; instrumentType?: string };
type HistoryPoint = { time: string; timestamp?: number; open: number|null; high: number|null; low: number|null; close: number; closeBRL?: number|null; fxDate?: string|null; fxRate?: number|null; volume: number|null };
type NewsItem = { title: string; originalTitle: string; description: string; link: string; source: string; publishedAt: string|null; category: string; language: string; relationshipType?: 'ticker'|'company'|'fund'|'manager'|'holdings'|'sector'; relevance?: number };
type Dividend = { amount: number; date: string; timestamp: number; type?: string; paymentDate?: string|null };
type DividendPayload = { currency: string; events: Dividend[]; total12m: number; payments12m: number; dividendGrowth: number|null; source: string; sourceUrl: string; note: string };
type Fundamentals = { metrics: Record<string, number|null>; annual: { revenue: Array<{year:number;value:number}>; operatingIncome: Array<{year:number;value:number}>; netIncome: Array<{year:number;value:number}>; assets: Array<{year:number;value:number}>; liabilities: Array<{year:number;value:number}>; equity: Array<{year:number;value:number}>; operatingCashFlow: Array<{year:number;value:number}>; capex: Array<{year:number;value:number}>; dilutedEps: Array<{year:number;value:number}> }; source: string; sourceUrl: string; coverage: string };
const money = (value:number|null|undefined,currency:string) => value == null ? '—' : new Intl.NumberFormat('pt-BR',{style:'currency',currency,maximumFractionDigits:2}).format(value);
const fmtDate = (value:string|null) => value ? new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(value)) : 'Data não informada';
const relationLabel = (value: NewsItem['relationshipType']) => ({ticker:'Menção ao ticker',company:'Empresa',fund:'Fundo/ETF',manager:'Gestora',holdings:'Empresa da carteira',sector:'Setor'})[value ?? 'company'];
const periods = [{id:'1d',label:'1D',interval:'1m'},{id:'5d',label:'5D',interval:'5m'},{id:'1mo',label:'1M',interval:'30m'},{id:'6mo',label:'6M',interval:'1d'},{id:'1y',label:'1A',interval:'1d'},{id:'3y',label:'3A',interval:'1wk'},{id:'5y',label:'5A',interval:'1wk'},{id:'10y',label:'10A',interval:'1mo'},{id:'max',label:'MAX',interval:'1mo'}] as const;
const intervals = ['1m','5m','15m','30m','60m','1d','1wk','1mo'];
const horizons = [{months:1,label:'1 mês'},{months:6,label:'6 meses'},{months:12,label:'1 ano'},{months:36,label:'3 anos'},{months:60,label:'5 anos'},{months:120,label:'10 anos'}];

export function GlobalEquitiesResearch({symbol,currency,price,fxRate,instrumentType='Ação/ADR'}:Props) {
  const isFund = instrumentType.toLowerCase().includes('etf');
  const moneyBRL = (value:number|null|undefined, sourceCurrency=currency) => value == null ? '—' : money(value * (sourceCurrency === 'BRL' ? 1 : fxRate), 'BRL');
  const [tab,setTab] = useState<ResearchTab>('intelligence');
  const [news,setNews] = useState<NewsItem[]>([]);
  const [newsError,setNewsError] = useState('');
  const [newsNote,setNewsNote] = useState('');
  const [newsLoading,setNewsLoading] = useState(false);
  const [history,setHistory] = useState<HistoryPoint[]>([]);
  const [historyError,setHistoryError] = useState('');
  const [historyLoading,setHistoryLoading] = useState(false);
  const [period,setPeriod] = useState<(typeof periods)[number]['id']>('1y');
  const [interval,setInterval] = useState('1d');
  const [historyNote,setHistoryNote] = useState('');
  const [historyAsOf,setHistoryAsOf] = useState<string|null>(null);
  const [historyCurrency,setHistoryCurrency] = useState(currency);
  const [historyFxNote,setHistoryFxNote] = useState('');
  const [dividends,setDividends] = useState<DividendPayload|null>(null);
  const [dividendError,setDividendError] = useState('');
  const [dividendLoading,setDividendLoading] = useState(false);
  const [fundamentals,setFundamentals] = useState<Fundamentals|null>(null);
  const [fundamentalsError,setFundamentalsError] = useState('');
  const [fundamentalsLoading,setFundamentalsLoading] = useState(false);
  const [quantity,setQuantity] = useState('10');
  const [purchasePrice,setPurchasePrice] = useState(String(price));
  const [horizon,setHorizon] = useState(12);
  const [reinvest,setReinvest] = useState(false);

  useEffect(() => {
    let active = true; setNewsLoading(true); setNewsError(''); setNewsNote('');
    fetch('/api/global-equities/news?symbol='+encodeURIComponent(symbol)).then(async r => { const p=await r.json(); if(!r.ok) throw new Error(p.message||'Notícias indisponíveis'); if(active) { setNews(p.items??[]); setNewsNote(p.note??''); } }).catch(e=>{if(active)setNewsError(e instanceof Error?e.message:'Notícias indisponíveis');}).finally(()=>{if(active)setNewsLoading(false);});
    return ()=>{active=false;};
  },[symbol]);

  useEffect(() => {
    let active = true; setHistoryLoading(true); setHistoryError(''); setHistory([]);
    fetch('/api/global-equities/history?symbol='+encodeURIComponent(symbol)+'&period='+period+'&interval='+interval).then(async r=>{const p=await r.json();if(!r.ok)throw new Error(p.message||'Histórico indisponível');if(active){setHistory(p.points??[]);setHistoryNote(p.note??'');setHistoryAsOf(p.asOf??null);setHistoryCurrency(p.displayCurrency??p.currency??currency);setHistoryFxNote(p.fxNote??'');}}).catch(e=>{if(active)setHistoryError(e instanceof Error?e.message:'Histórico indisponível');}).finally(()=>{if(active)setHistoryLoading(false);});
    return ()=>{active=false;};
  },[symbol,period,interval,currency]);

  useEffect(() => {
    let active=true;setDividendLoading(true);setDividendError('');setDividends(null);
    fetch('/api/global-equities/dividends?symbol='+encodeURIComponent(symbol)).then(async r=>{const p=await r.json();if(!r.ok)throw new Error(p.message||'Dividendos indisponíveis');if(active)setDividends(p);}).catch(e=>{if(active)setDividendError(e instanceof Error?e.message:'Dividendos indisponíveis');}).finally(()=>{if(active)setDividendLoading(false);});
    return ()=>{active=false;};
  },[symbol]);

  useEffect(() => {
    if (isFund) { setFundamentals(null); setFundamentalsError('Indicadores e demonstrações de uma empresa não se aplicam a um ETF. Dados próprios do fundo dependem de fonte específica.'); setFundamentalsLoading(false); return; }
    let active=true;setFundamentalsLoading(true);setFundamentalsError('');
    fetch('/api/global-equities/fundamentals?symbol='+encodeURIComponent(symbol)).then(async r=>{const p=await r.json();if(!r.ok)throw new Error(p.message||'Fundamentos indisponíveis');if(active)setFundamentals(p);}).catch(e=>{if(active)setFundamentalsError(e instanceof Error?e.message:'Fundamentos indisponíveis');}).finally(()=>{if(active)setFundamentalsLoading(false);});
    return ()=>{active=false;};
  },[symbol,isFund]);

  useEffect(() => { setPurchasePrice(String(price * fxRate)); }, [symbol,price,fxRate]);
  const qty = Math.max(0,Number(quantity.replace(',','.'))||0);
  const buyPrice = Math.max(0,Number(purchasePrice.replace(',','.'))||0);
  const monthlyYield = ((dividends?.total12m??0) * fxRate)/12;
  const priceBRL = price * fxRate;
  const simulation = useMemo(()=>{
    let shares=qty; let received=0;
    for(let month=0;month<horizon;month++){
      const cash=shares*monthlyYield; received+=cash;
      if(reinvest && priceBRL>0) shares += cash/priceBRL;
    }
    return {received,shares,invested:qty*buyPrice,finalValue:shares*priceBRL+(reinvest?0:received)};
  },[qty,buyPrice,priceBRL,monthlyYield,horizon,reinvest]);
  const yieldPct = price>0 && dividends && dividends.payments12m>0 ? dividends.total12m/price*100 : null;
  const lastPaidEvent = dividends?.events.filter(event => event.paymentDate
    ? new Date(event.paymentDate + 'T23:59:59').getTime() <= Date.now()
    : new Date(event.date).getTime() <= Date.now()).at(-1) ?? null;
  const selectedPeriod = periods.find(p=>p.id===period);
  const historyUsesBrl = history.length>0 && history.every(point=>point.closeBRL!=null);
  const historyDisplayCurrency = historyUsesBrl ? 'BRL' : historyCurrency;
  const historyValues = history.map(point=>historyUsesBrl ? point.closeBRL! : point.close);

  const nav = [
    {id:'intelligence',label:'Inteligência',icon:Newspaper},
    {id:'history',label:'Histórico',icon:Activity},
    {id:'dividends',label:'Dividendos',icon:CalendarDays},
    {id:'quantitative',label:'Análise de Dados',icon:BrainCircuit},
    ...(!isFund ? [{id:'fundamentals',label:'Fundamentos',icon:TrendingUp},{id:'financial',label:'Financeiro',icon:BookOpen}] : []),
  ] as const;

  return <section className="global-research panel">
    <div className="global-research-heading"><div><span className="global-equities-kicker">CENTRO DE ANÁLISE · {symbol}</span><h3>Pesquisa e inteligência</h3><p>Notícias, histórico de mercado, proventos e demonstrações disponíveis para este ativo.</p></div><span className="global-research-currency">BRL · original {currency}</span></div>
    <div className="global-research-nav" role="tablist" aria-label="Análise do ativo">
      {nav.map(item=>{const Icon=item.icon;return <button key={item.id} type="button" role="tab" aria-selected={tab===item.id} className={tab===item.id?'active':''} onClick={()=>setTab(item.id as ResearchTab)}><Icon size={15}/>{item.label}</button>;})}
    </div>

    {tab==='intelligence' && <div className="global-research-content">
      <div className="global-research-subhead"><div><span className="global-equities-kicker">NOTÍCIAS DA EMPRESA</span><h4>Inteligência em português</h4></div><button type="button" onClick={()=>{setNewsError('');setNewsNote('');setNewsLoading(true);fetch('/api/global-equities/news?symbol='+encodeURIComponent(symbol)).then(async r=>{const p=await r.json();if(!r.ok)throw new Error(p.message||'Provedores de notícias indisponíveis');setNews(p.items??[]);setNewsNote(p.note??'');}).catch(e=>setNewsError(e instanceof Error?e.message:'Falha ao atualizar')).finally(()=>setNewsLoading(false));}}><RefreshCw size={13}/> Atualizar</button></div>
      {newsLoading&&<p className="global-equities-state">Buscando notícias e preparando traduções…</p>}
      {newsError&&<p className="global-equities-error" role="status">{newsError}</p>}
      {!newsLoading&&!newsError&&!news.length&&<div className="global-research-empty"><Newspaper/><strong>Nenhuma notícia diretamente relacionada encontrada</strong><span>As fontes consultadas não encontraram matérias com correspondência suficiente para {symbol}. A busca inclui, quando configurados, gestora, composição e setor; isso não significa ausência de acontecimentos.</span></div>}
      <div className="global-research-news">{news.map((item,i)=><article key={item.link+i} className="global-research-news-item"><div className="global-research-news-meta"><span>{item.category} · {relationLabel(item.relationshipType)}</span><time>{fmtDate(item.publishedAt)}</time></div><h5>{item.title}</h5>{item.title!==item.originalTitle&&<p className="global-research-original">Original: {item.originalTitle}</p>}<p>{item.description||'Resumo não fornecido pela fonte.'}</p><div className="global-research-news-footer"><span>{item.source} · {item.language}</span><a href={item.link} target="_blank" rel="noreferrer">Abrir fonte <ExternalLink size={12}/></a></div></article>)}</div>
      <p className="global-equities-data-note">{newsNote} Tradução automática quando disponível. Confirme informações relevantes na publicação original. Notícias podem ter atraso ou não cobrir todos os acontecimentos.</p>
      <div className="global-research-analysis"><div className="global-research-subhead"><div><span className="global-equities-kicker">LEITURA DE INDICADORES</span><h4>Análise contextual disponível</h4></div></div>
        {fundamentalsLoading&&<p>Consultando fatos financeiros reportados…</p>}
        {fundamentalsError&&<p className="global-equities-state">A análise fundamentalista ainda não está disponível para este ticker: {fundamentalsError}</p>}
        {fundamentals&&<div className="global-research-insights">
          <Insight title="Crescimento" value={fundamentals.metrics.revenueGrowth} unit="%" positive={true} detail="Variação anual da receita reportada na SEC."/>
          <Insight title="Margem operacional" value={fundamentals.metrics.operatingMargin} unit="%" positive={true} detail="Parcela da receita que permanece após despesas operacionais."/>
          <Insight title="Rentabilidade (ROE)" value={fundamentals.metrics.returnOnEquity} unit="%" positive={true} detail="Lucro líquido em relação ao patrimônio líquido reportado."/>
          <Insight title="Alavancagem" value={fundamentals.metrics.debtToEquity} unit="x" positive={false} detail="Passivos totais divididos pelo patrimônio; não equivale necessariamente à dívida financeira."/>
        </div>}
        <p className="global-equities-coverage">Leitura baseada em indicadores históricos, não em modelo generativo. Não constitui recomendação nem previsão. Dados ausentes não são estimados.</p>
      </div>
    </div>}

    {tab==='history' && <div className="global-research-content">
      <div className="global-research-subhead"><div><span className="global-equities-kicker">SÉRIE HISTÓRICA</span><h4>Variação do preço</h4></div><span className="global-research-asof">Atualizado: {fmtDate(historyAsOf)}</span></div>
      <div className="global-research-periods">{periods.map(p=><button key={p.id} type="button" className={period===p.id?'active':''} onClick={()=>{setPeriod(p.id);setInterval(p.interval);}}>{p.label}</button>)}</div>
      <div className="global-research-intervals"><label>Granularidade <select value={interval} onChange={e=>setInterval(e.target.value)}>{intervals.map(v=><option key={v} value={v}>{v==='60m'?'1 hora':v==='1d'?'1 dia':v==='1wk'?'1 semana':v==='1mo'?'1 mês':v}</option>)}</select></label><span>{selectedPeriod?.label} · candles {interval==='60m'?'de 1 hora':interval}</span></div>
      {historyLoading&&<p className="global-equities-state">Carregando série histórica…</p>}
      {historyError&&<p className="global-equities-error" role="status">{historyError}</p>}
      {!historyLoading&&!historyError&&history.length>0&&<div className="global-research-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={history.map(point=>({...point,close:historyUsesBrl ? point.closeBRL! : point.close}))}><defs><linearGradient id="researchFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9270e8" stopOpacity={0.28}/><stop offset="100%" stopColor="#9270e8" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="time" minTickGap={40} tickFormatter={v=>new Date(v).toLocaleDateString('pt-BR',{day:'2-digit',month:'short',year:period==='1d'||period==='5d'?undefined:'2-digit'})}/><YAxis width={66} domain={['auto','auto']} tickFormatter={v=>money(Number(v),historyDisplayCurrency)}/><Tooltip labelFormatter={v=>fmtDate(String(v))} formatter={v=>[money(Number(v),historyDisplayCurrency),'Fechamento · '+historyDisplayCurrency]}/><Area type="monotone" dataKey="close" stroke="#9270e8" fill="url(#researchFill)" strokeWidth={2} dot={false}/></AreaChart></ResponsiveContainer></div>}
      <div className="global-research-data-grid"><Data label="Pontos retornados" value={String(history.length)}/><Data label="Último fechamento" value={history.length?money(historyValues.at(-1)??null,historyDisplayCurrency):'—'}/><Data label="Maior máxima" value={history.length?money(Math.max(...history.map(p=>{const value=p.high??p.close;return historyUsesBrl?value*(p.fxRate??1):value;})),historyDisplayCurrency):'—'}/><Data label="Menor mínima" value={history.length?money(Math.min(...history.map(p=>{const value=p.low??p.close;return historyUsesBrl?value*(p.fxRate??1):value;})),historyDisplayCurrency):'—'}/></div>
      <p className="global-equities-data-note">{historyNote} {historyFxNote} Granularidade intradiária depende dos limites do provedor.</p>
    </div>}

    {tab==='dividends' && <div className="global-research-content">
      <div className="global-research-subhead"><div><span className="global-equities-kicker">PROVENTOS</span><h4>Histórico de dividendos</h4></div><span className="global-research-asof">{dividends?.payments12m??0} pagamentos em 12 meses</span></div>
      {dividendLoading&&<p className="global-equities-state">Consultando eventos históricos…</p>}
      {dividendError&&<p className="global-equities-error" role="status">{dividendError}</p>}
      {dividends&&<>
        <div className="global-research-dividend-summary"><Data label="Dividendos por ação · 12M" value={dividends.payments12m>0?moneyBRL(dividends.total12m,dividends.currency):'—'}/><Data label="Yield histórico indicativo" value={yieldPct===null?'—':yieldPct.toFixed(2)+'%'}/><Data label="Crescimento vs. ano anterior" value={dividends.dividendGrowth===null?'—':(dividends.dividendGrowth>0?'+':'')+dividends.dividendGrowth.toFixed(2)+'%'}/><Data label="Último pagamento registrado" value={lastPaidEvent?fmtDate(lastPaidEvent.paymentDate??lastPaidEvent.date):'—'}/></div>
        {dividends.events.length>0&&<><div className="global-research-subhead"><div><span className="global-equities-kicker">SIMULADOR</span><h4>Quanto poderia receber?</h4></div></div>
        <div className="global-research-simulator">
          <label>Quantidade de ações<input type="number" min="0" step="0.001" value={quantity} onChange={e=>setQuantity(e.target.value)}/></label>
          <label>Preço de compra considerado<input type="number" min="0.00000001" step="any" value={purchasePrice} onChange={e=>setPurchasePrice(e.target.value)}/></label>
          <label>Horizonte<select value={horizon} onChange={e=>setHorizon(Number(e.target.value))}>{horizons.map(h=><option key={h.months} value={h.months}>{h.label}</option>)}</select></label>
          <label className="global-research-check"><input type="checkbox" checked={reinvest} onChange={e=>setReinvest(e.target.checked)}/> Reinvestir os dividendos</label>
        </div>
        <div className="global-research-simulation-result"><div><span>Capital investido estimado</span><strong>{money(simulation.invested,'BRL')}</strong></div><div><span>Recebimento estimado no período</span><strong>{money(simulation.received,'BRL')}</strong></div><div><span>Quantidade final simulada</span><strong>{simulation.shares.toFixed(4)}</strong></div><div><span>Patrimônio estimado ao preço atual</span><strong>{money(simulation.finalValue,'BRL')}</strong></div></div>
        <p className="global-equities-data-note">Simulação simplificada por taxa mensal equivalente ao total histórico dos últimos 12 meses, convertida pela taxa de referência atual, sem calendário futuro, crescimento, variação de preço, custos ou impostos. Com reinvestimento, assume preço constante e frações de ações. Não é previsão nem promessa de pagamento.</p></>}
        <div className="global-research-subhead"><div><span className="global-equities-kicker">PAGAMENTOS REGISTRADOS</span><h4>Histórico disponível ({dividends.events.length})</h4></div></div>
        {dividends.events.length? <div className="global-research-table-wrap"><table><thead><tr><th>Tipo</th><th>Data-com</th><th>Pagamento</th><th>Valor por BDR</th><th>Moeda</th></tr></thead><tbody>{[...dividends.events].reverse().slice(0,100).map((event,i)=><tr key={event.timestamp+i}><td>{event.type??'Provento'}</td><td>{new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium'}).format(new Date(event.date))}</td><td>{event.paymentDate?new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium'}).format(new Date(event.paymentDate+'T12:00:00')):'—'}</td><td>{moneyBRL(event.amount,dividends.currency)}</td><td>{dividends.currency}</td></tr>)}</tbody></table></div>:<div className="global-research-empty"><CalendarDays/><strong>Sem pagamentos no histórico fornecido</strong><span>Isso não confirma que a empresa nunca pagou dividendos.</span></div>}
        <p className="global-equities-data-note">{dividends.note} Eventos com data-com futura aparecem no histórico, mas não entram no total dos últimos 12 meses nem no yield até a data do evento. Valores convertidos para R$ pela taxa de referência atual, não pela taxa histórica da data do pagamento. Fonte: <a href={dividends.sourceUrl} target="_blank" rel="noreferrer">{dividends.source}</a>.</p>
      </>}
    </div>}

    {tab==='fundamentals' && <div className="global-research-content">
      <div className="global-research-subhead"><div><span className="global-equities-kicker">INDICADORES</span><h4>Fundamentos da empresa</h4></div></div>
      {isFund&&<p className="global-equities-data-note">Este instrumento é um ETF/BDR de ETF. Indicadores empresariais e demonstrações corporativas não são aplicáveis. Dados próprios do fundo (índice, taxa, patrimônio, composição e distribuições) exigem fonte específica.</p>}
      {fundamentalsLoading&&<p className="global-equities-state">Consultando SEC EDGAR…</p>}
      {fundamentalsError&&<p className="global-equities-error" role="status">{fundamentalsError}</p>}
      {fundamentals&&<><div className="global-research-data-grid">{Object.entries(fundamentals.metrics).map(([key,value])=><Data key={key} label={key.replace(/([A-Z])/g,' $1').replace(/^./,s=>s.toUpperCase())} value={value===null?'—':value.toFixed(2)+(key==='debtToEquity'||key.startsWith('priceTo')?'x':'%')}/>)}</div><p className="global-equities-data-note">Fonte: <a href={fundamentals.sourceUrl} target="_blank" rel="noreferrer">{fundamentals.source}</a>. {fundamentals.coverage}</p></>}
    </div>}

    {tab==='quantitative' && <div className="global-research-content"><QuantitativeAnalysisPanel symbol={symbol} assetClass="global" currency={currency}/></div>}

    {tab==='financial' && <div className="global-research-content">
      <div className="global-research-subhead"><div><span className="global-equities-kicker">DEMONSTRAÇÕES</span><h4>Histórico financeiro anual</h4></div></div>
      {fundamentalsLoading&&<p className="global-equities-state">Consultando demonstrações…</p>}
      {fundamentalsError&&<p className="global-equities-error" role="status">{fundamentalsError}</p>}
      {fundamentals&&<><div className="global-research-table-wrap"><table><thead><tr><th>Exercício</th><th>Receita</th><th>EBIT</th><th>Lucro líquido</th><th>Ativos</th><th>Passivos</th><th>Patrimônio</th><th>Fluxo operacional</th><th>EPS</th></tr></thead><tbody>{fundamentals.annual.revenue.map(row=>{const get=(rows:Array<{year:number;value:number}>)=>rows.find(r=>r.year===row.year)?.value??null;return <tr key={row.year}><td>{row.year}</td><td>{money(row.value,'USD')}</td><td>{money(get(fundamentals.annual.operatingIncome),'USD')}</td><td>{money(get(fundamentals.annual.netIncome),'USD')}</td><td>{money(get(fundamentals.annual.assets),'USD')}</td><td>{money(get(fundamentals.annual.liabilities),'USD')}</td><td>{money(get(fundamentals.annual.equity),'USD')}</td><td>{money(get(fundamentals.annual.operatingCashFlow),'USD')}</td><td>{money(get(fundamentals.annual.dilutedEps),'USD')}</td></tr>;})}</tbody></table></div><p className="global-equities-data-note">Demonstrações anuais reportadas, não necessariamente dados trimestrais ou em tempo real. Valores em USD; disponibilidade depende do padrão XBRL adotado pela companhia.</p></>}
    </div>}
  </section>;
}

function Data({label,value}:{label:string;value:string}){return <div className="global-research-data"><span>{label}</span><strong>{value}</strong></div>}
function Insight({title,value,unit,positive,detail}:{title:string;value:number|null|undefined;unit:string;positive:boolean;detail:string}){const favorable=value===null||value===undefined?null:positive?value>=0:value<=1;return <article><span>{title}</span><strong className={favorable===null?'':favorable?'positive':'negative'}>{value===null||value===undefined?'—':value.toFixed(2)+unit}</strong><small>{detail}</small>{favorable===null&&<em>Dados insuficientes</em>}</article>}
