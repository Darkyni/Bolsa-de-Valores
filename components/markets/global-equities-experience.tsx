'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Activity, ArrowDownRight, ArrowUpRight, Bookmark, BookmarkCheck, BookmarkPlus, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { DetailDrawer } from '@/components/ui/detail-drawer';
import { GlobalEquitiesResearch } from '@/components/markets/global-equities-research';

type Asset = { symbol:string; name:string; sector:string; exchange:string; country:string; currency:string; instrumentType?:string; catalogOrigin?:string; nubankAvailability?:string; underlyingSymbol?:string; ratio?:string };
type Point = { date:string; close:number; volume:number|null };
type Quote = { symbol:string; name:string; price:number; currency:string; exchange:string; marketState:string; asOf:string|null; previousClose:number|null; changePercent:number|null; dayHigh:number|null; dayLow:number|null; volume:number|null; fiftyTwoWeekHigh:number|null; fiftyTwoWeekLow:number|null; points:Point[]; source:string; sourceUrl:string; quality:string; note:string };
type IndexQuote = { symbol:string; name:string; region:string; price:number; currency:string; changePercent:number|null; asOf:string|null };
type Payload = { assets?:Asset[]; coverage?:string; message?:string };
type FxPayload = { results?:Array<{date:string;base:string;quote:string;rate:number}>; message?:string; retrievedAt?:string };
const PAGE_SIZE=10;
const money=(value:number|null|undefined,currency='BRL')=>value==null||!Number.isFinite(value)?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency,maximumFractionDigits:2}).format(value);
const pct=(value:number|null|undefined)=>value==null?'—':(value>0?'+':'')+value.toFixed(2)+'%';
const date=(value:string|null|undefined)=>value?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value)):'Horário não informado';
const compact=(value:number|null|undefined)=>value==null?'—':new Intl.NumberFormat('pt-BR',{notation:'compact',maximumFractionDigits:1}).format(value);

export function GlobalEquitiesExperience(){
 const [assets,setAssets]=useState<Asset[]>([]);
 const [coverage,setCoverage]=useState('');
 const [indices,setIndices]=useState<IndexQuote[]>([]);
 const [indicesMessage,setIndicesMessage]=useState('Consultando índices internacionais…');
 const [search,setSearch]=useState('');
 const [sector,setSector]=useState('Todos');
 const [kind,setKind]=useState('Todos');
 const [sort,setSort]=useState('name');
 const [page,setPage]=useState(1);
 const [quotes,setQuotes]=useState<Record<string,Quote>>({});
 const [fxRates,setFxRates]=useState<Record<string,{rate:number;date:string;retrievedAt:string}>>({BRL:{rate:1,date:'',retrievedAt:''}});
 const [selected,setSelected]=useState('');
 const [quote,setQuote]=useState<Quote|null>(null);
 const [range,setRange]=useState('3mo');
 const [drawerOpen,setDrawerOpen]=useState(false);
 const [loadingCatalog,setLoadingCatalog]=useState(true);
 const [loadingQuotes,setLoadingQuotes]=useState(false);
 const [detailLoading,setDetailLoading]=useState(false);
 const [error,setError]=useState('');
 const [fxError,setFxError]=useState('');
 const [fxRefreshTick,setFxRefreshTick]=useState(0);
 const [watch,setWatch]=useState<string[]>([]);
 const [watchOnly,setWatchOnly]=useState(false);
 const [watchMessage,setWatchMessage]=useState('');
 const [watchBusy,setWatchBusy]=useState(false);

 const loadCatalog=useCallback(async()=>{
  setLoadingCatalog(true);setError('');
  try{const r=await fetch('/api/global-equities',{cache:'no-store'});const p=await r.json() as Payload;if(!r.ok)throw new Error(p.message||'Catálogo indisponível');setAssets(p.assets??[]);setCoverage(p.coverage??'');}
  catch(e){setError(e instanceof Error?e.message:'Não foi possível carregar o catálogo.');}
  finally{setLoadingCatalog(false);}
 },[]);
 useEffect(()=>{void loadCatalog();},[loadCatalog]);
 useEffect(()=>{let active=true;fetch('/api/global-equities/indices',{cache:'no-store'}).then(async r=>{const p=await r.json() as {indices?:IndexQuote[];coverage?:string;message?:string};if(!r.ok)throw new Error(p.message||'Índices indisponíveis');if(active){setIndices(p.indices??[]);setIndicesMessage(p.coverage??'');}}).catch(e=>{if(active)setIndicesMessage(e instanceof Error?e.message:'Índices indisponíveis');});return()=>{active=false;};},[]);
 useEffect(()=>{fetch('/api/global-equities/watchlist',{cache:'no-store'}).then(async r=>{const p=await r.json() as {items?:Array<{symbol:string;display_order?:number}>};if(r.ok)setWatch((p.items??[]).sort((a,b)=>(a.display_order??0)-(b.display_order??0)).map(x=>x.symbol));}).catch(()=>undefined);},[]);

 const sectors=useMemo(()=>['Todos',...Array.from(new Set(assets.map(a=>a.sector))).sort((a,b)=>a.localeCompare(b,'pt-BR'))],[assets]);
 const kinds=useMemo(()=>['Todos',...Array.from(new Set(assets.map(a=>a.instrumentType??'Ação/ADR'))).sort()],[assets]);
 const filtered=useMemo(()=>{
  const term=search.trim().toLocaleLowerCase('pt-BR');
  const rows=assets.filter(a=>(!watchOnly||watch.includes(a.symbol))&&(sector==='Todos'||sector===a.sector)&&(kind==='Todos'||(a.instrumentType??'Ação/ADR')===kind)&&(!term||[a.symbol,a.name,a.sector,a.country,a.exchange,a.instrumentType??''].some(v=>v.toLocaleLowerCase('pt-BR').includes(term))));
  return rows.sort((a,b)=>watchOnly?watch.indexOf(a.symbol)-watch.indexOf(b.symbol):sort==='change'?(quotes[b.symbol]?.changePercent??-Infinity)-(quotes[a.symbol]?.changePercent??-Infinity):sort==='price'?(brlPrice(quotes[b.symbol],fxRates)??-Infinity)-(brlPrice(quotes[a.symbol],fxRates)??-Infinity):a.name.localeCompare(b.name,'pt-BR'));
 },[assets,search,sector,kind,sort,quotes,fxRates,watchOnly,watch]);
 const pageCount=Math.max(1,Math.ceil(filtered.length/PAGE_SIZE));
 const currentPage=Math.min(page,pageCount);
 const pageAssets=useMemo(()=>filtered.slice((currentPage-1)*PAGE_SIZE,currentPage*PAGE_SIZE),[filtered,currentPage]);
 const pageSymbols=pageAssets.map(a=>a.symbol).join(',');
 const currencies=useMemo(()=>[...new Set(Object.values(quotes).map(q=>q.currency).filter(c=>c&&c!=='BRL'))].join(','),[quotes]);

 const loadPageQuotes=useCallback(async()=>{
  if(!pageSymbols)return;
  setLoadingQuotes(true);
  try{const r=await fetch('/api/global-equities?symbols='+encodeURIComponent(pageSymbols)+'&range=1mo',{cache:'no-store'});const p=await r.json() as {data?:Quote[];message?:string};if(!r.ok)throw new Error(p.message||'Cotações indisponíveis');setQuotes(current=>({...current,...Object.fromEntries((p.data??[]).map(q=>[q.symbol,q]))}));}
  catch(e){setError(e instanceof Error?e.message:'Não foi possível atualizar as cotações.');}
  finally{setLoadingQuotes(false);}
 },[pageSymbols]);
 useEffect(()=>{void loadPageQuotes();},[loadPageQuotes]);
 useEffect(()=>{const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void loadPageQuotes();},60_000);return()=>window.clearInterval(timer);},[loadPageQuotes]);
 useEffect(()=>{const timer=window.setInterval(()=>{if(document.visibilityState==='visible')setFxRefreshTick(value=>value+1);},60_000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>{
  if(!currencies)return;
  let active=true;setFxError('');
  const list=currencies.split(',').filter(Boolean);
  Promise.all(list.map(async base=>{
   try{const r=await fetch('/api/market-data/fx?base='+base+'&quotes=BRL',{cache:'no-store'});const p=await r.json() as FxPayload;if(!r.ok)throw new Error(p.message||'Câmbio indisponível');const item=p.results?.[0];return item?{base,value:{rate:item.rate,date:item.date,retrievedAt:p.retrievedAt??new Date().toISOString()}}:null;}
   catch{return null;}
  })).then(rows=>{if(!active)return;const next:Record<string,{rate:number;date:string;retrievedAt:string}>={BRL:{rate:1,date:'',retrievedAt:''}};for(const row of rows)if(row)next[row.base]=row.value;setFxRates(current=>({...current,...next}));if(rows.some(row=>row===null))setFxError('Algumas taxas cambiais não foram retornadas; os preços sem câmbio confiável ficam indisponíveis.');});
  return()=>{active=false;};
 },[currencies,fxRefreshTick]);
 useEffect(()=>{setPage(1);},[search,sector,kind,sort]);

 const selectedAsset=assets.find(a=>a.symbol===selected)??null;
 const fxRate=quote?(quote.currency==='BRL'?1:fxRates[quote.currency]?.rate??null):null;
 const convert=(q:Quote|null|undefined)=>{if(!q)return null;const rate=q.currency==='BRL'?1:fxRates[q.currency]?.rate;return rate? q.price*rate:null;};
 const openAsset=(asset:Asset)=>{setSelected(asset.symbol);setQuote(quotes[asset.symbol]??null);setRange('3mo');setDrawerOpen(true);};
 const refreshSelected=useCallback(async(symbol:string,period:string)=>{
  setDetailLoading(true);setError('');
  try{const r=await fetch('/api/global-equities?symbol='+encodeURIComponent(symbol)+'&range='+period,{cache:'no-store'});const p=await r.json() as {data?:Quote;message?:string};if(!r.ok||!p.data)throw new Error(p.message||'Cotação indisponível');setQuote(current=>period==='1d'&&current?.symbol===symbol?{...p.data!,points:current.points}:p.data!);setQuotes(current=>({...current,[symbol]:p.data!}));}
  catch(e){setError(e instanceof Error?e.message:'Cotação indisponível para este ativo.');}
  finally{setDetailLoading(false);}
 },[]);
 useEffect(()=>{if(drawerOpen&&selected)void refreshSelected(selected,range);},[drawerOpen,selected,range,refreshSelected]);
 useEffect(()=>{if(!drawerOpen||!selected)return;const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refreshSelected(selected,'1d');},60_000);return()=>window.clearInterval(timer);},[drawerOpen,selected,refreshSelected]);
 const reorderWatch=async(symbol:string,direction:-1|1)=>{const index=watch.indexOf(symbol);const nextIndex=index+direction;if(index<0||nextIndex<0||nextIndex>=watch.length)return;const next=[...watch];[next[index],next[nextIndex]]=[next[nextIndex],next[index]];setWatch(next);try{const response=await fetch('/api/global-equities/watchlist',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({symbols:next})});if(!response.ok)throw new Error('Não foi possível salvar a ordem dos favoritos.');}catch(e){setWatch(watch);setWatchMessage(e instanceof Error?e.message:'Falha ao ordenar favoritos.');}};
 const toggleWatch=async(asset:Asset)=>{
  if(watchBusy)return;setWatchBusy(true);setWatchMessage('');
  const saved=watch.includes(asset.symbol);
  try{const r=await fetch(saved?'/api/global-equities/watchlist?symbol='+encodeURIComponent(asset.symbol):'/api/global-equities/watchlist',{method:saved?'DELETE':'POST',headers:saved?undefined:{'Content-Type':'application/json'},body:saved?undefined:JSON.stringify({symbol:asset.symbol,companyName:asset.name,exchange:asset.exchange})});const p=await r.json() as {message?:string};if(!r.ok)throw new Error(p.message||'Não foi possível atualizar a lista');setWatch(current=>saved?current.filter(x=>x!==asset.symbol):[...current,asset.symbol]);setWatchMessage(saved?'Ativo removido da lista sincronizada.':'Ativo salvo na lista sincronizada.');}
  catch(e){setWatchMessage(e instanceof Error?e.message:'Não foi possível atualizar a lista.');}
  finally{setWatchBusy(false);}
 };
 const selectedRate=quote?.currency==='BRL'?1:quote?fxRates[quote.currency]?.rate:null;

 return <div className="global-equities">
  <section className="global-equities-hero">
   <div><span className="global-equities-kicker">KRYPTON · MERCADOS INTERNACIONAIS</span><h2>Investimentos globais</h2><p>Uma lista organizada de ações, ETFs e BDRs internacionais. Todos os preços apresentados em reais.</p></div>
   <div className="global-equities-hero-stat"><strong>{assets.length||'—'}</strong><span>ativos cadastrados</span></div>
  </section>
  <section className="global-equities-indices panel">
   <div className="global-equities-section-head"><div><span className="global-equities-kicker">TERMÔMETRO GLOBAL</span><h3>Índices internacionais</h3></div><span>{indicesMessage}</span></div>
   {indices.length?<div className="global-equities-index-grid">{indices.map(item=><article key={item.symbol}><span>{item.name}</span><small>{item.region}</small><strong>{new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(item.price)} pts</strong><b className={item.changePercent==null?'neutral':item.changePercent>=0?'positive':'negative'}>{pct(item.changePercent)}</b></article>)}</div>:<p className="global-equities-state">{indicesMessage}</p>}
   <p className="global-equities-coverage">Índices exibidos em pontos. Cotações de referência, sujeitas a atraso e à disponibilidade dos provedores.</p>
  </section>
  <section className="global-equities-list panel">
   <div className="global-equities-section-head"><div><span className="global-equities-kicker">CATÁLOGO INTERNACIONAL</span><h3>{watchOnly?'Minha observação':'Ativos globais'}</h3></div><div className="global-equities-list-actions"><button type="button" className={'global-equities-watch-filter'+(watchOnly?' active':'')} onClick={()=>{setWatchOnly(value=>!value);setPage(1);}}><BookmarkCheck size={14}/> Minha observação <span>{watch.length}</span></button><span>{filtered.length.toLocaleString('pt-BR')} ativos</span></div></div>
   <div className="global-equities-toolbar">
    <label className="global-equities-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar nome, ticker, bolsa, país ou setor"/></label>
    <label className="global-equities-select"><span>Setor</span><select value={sector} onChange={e=>setSector(e.target.value)}>{sectors.map(s=><option key={s}>{s}</option>)}</select></label>
    <label className="global-equities-select"><span>Instrumento</span><select value={kind} onChange={e=>setKind(e.target.value)}>{kinds.map(s=><option key={s}>{s}</option>)}</select></label>
    <label className="global-equities-select"><span>Ordenar</span><select value={sort} onChange={e=>setSort(e.target.value)}><option value="name">Nome A–Z</option><option value="price">Preço (R$)</option><option value="change">Variação</option></select></label>
    <button type="button" className="global-equities-refresh" onClick={()=>void loadPageQuotes()} disabled={loadingQuotes}><RefreshCw size={14}/>Atualizar</button>
   </div>
   {error&&<p className="global-equities-error" role="alert">{error}</p>}
   {fxError&&<p className="global-equities-coverage" role="status">{fxError}</p>}
   {watchMessage&&<p className="global-equities-watch-message" role="status">{watchMessage}</p>}
   <div className="global-equities-table-wrap">
    <div className="global-equities-table-head"><span>Ativo</span><span>Preço em reais</span><span>Variação</span><span>Mercado</span><span aria-label="Favorito"/></div>
    {loadingCatalog&&<p className="global-equities-state">Carregando catálogo…</p>}
    {!loadingCatalog&&!filtered.length&&<p className="global-equities-state">Nenhum ativo encontrado para os filtros atuais.</p>}
    {pageAssets.map(asset=>{const q=quotes[asset.symbol];const value=convert(q);const isWatched=watch.includes(asset.symbol);const watchIndex=watch.indexOf(asset.symbol);return <div key={asset.symbol} className="global-equities-table-row-wrap"><button type="button" className="global-equities-table-row" onClick={()=>openAsset(asset)}>
      <span className="global-equities-row-asset"><span className="global-equities-avatar">{asset.symbol.slice(0,1)}</span><span><strong>{asset.symbol}</strong><small>{asset.name}</small><em>{asset.instrumentType??'Ação/ADR'} · {asset.sector}</em></span></span>
      <strong className="global-equities-row-price">{value==null?'—':money(value,'BRL')}</strong>
      <span className={q?.changePercent==null?'neutral':q.changePercent>=0?'positive':'negative'}>{pct(q?.changePercent)}</span>
      <small>{asset.exchange} · {q?.asOf?date(q.asOf):'Sem cotação'}</small>
     </button><div className="global-equities-row-tools"><button type="button" title={isWatched?'Remover dos favoritos':'Adicionar aos favoritos'} aria-label={isWatched?'Remover '+asset.symbol+' dos favoritos':'Adicionar '+asset.symbol+' aos favoritos'} aria-pressed={isWatched} disabled={watchBusy} onClick={()=>void toggleWatch(asset)}>{isWatched?<BookmarkCheck size={17}/>:<Bookmark size={17}/>}</button>{watchOnly&&<><button type="button" title="Mover para cima" aria-label="Mover favorito para cima" disabled={watchIndex<=0||watchBusy} onClick={()=>void reorderWatch(asset.symbol,-1)}><ChevronUp size={15}/></button><button type="button" title="Mover para baixo" aria-label="Mover favorito para baixo" disabled={watchIndex===watch.length-1||watchBusy} onClick={()=>void reorderWatch(asset.symbol,1)}><ChevronDown size={15}/></button></>}</div></div>;})}
   </div>
   <div className="global-equities-pagination"><span>Página {currentPage} de {pageCount} · {filtered.length} resultados</span><div><button type="button" aria-label="Página anterior" disabled={currentPage<=1} onClick={()=>setPage(p=>Math.max(1,p-1))}><ChevronLeft size={16}/></button><button type="button" aria-label="Próxima página" disabled={currentPage>=pageCount} onClick={()=>setPage(p=>Math.min(pageCount,p+1))}><ChevronRight size={16}/></button></div></div>
   <p className="global-equities-coverage">{coverage}</p>
   <p className="global-equities-coverage">Os BDRs de ETFs listados pela B3 foram incluídos como instrumentos negociados no Brasil; sua disponibilidade no aplicativo Nubank ainda não está individualmente confirmada. Valores em R$ são conversões por taxa de referência quando o ativo original é negociado em moeda estrangeira.</p>
  </section>
  {selectedAsset&&<DetailDrawer open={drawerOpen} onClose={()=>setDrawerOpen(false)} title={selectedAsset.symbol} subtitle={selectedAsset.name} eyebrow="ANÁLISE DO ATIVO">
   <div className="global-equities-detail">
    <div className="global-equities-detail-head"><div><span className="global-equities-kicker">{selectedAsset.instrumentType??'Ação/ADR'} · {selectedAsset.exchange}</span><h3>{selectedAsset.name}</h3><p>{selectedAsset.symbol} · {selectedAsset.country} · moeda original {quote?.currency??selectedAsset.currency}</p></div><button type="button" className="global-equities-watch" onClick={()=>void toggleWatch(selectedAsset)} disabled={watchBusy} aria-pressed={watch.includes(selectedAsset.symbol)}><BookmarkPlus size={15}/>{watch.includes(selectedAsset.symbol)?'Observando':'Observar'}</button></div>
    {quote&&<><div className="global-equities-price"><strong>{fxRate==null?'Câmbio indisponível':money(quote.price*fxRate,'BRL')}</strong><span className={quote.changePercent==null?'neutral':quote.changePercent>=0?'positive':'negative'}>{quote.changePercent==null?'Variação indisponível':<>{quote.changePercent>=0?<ArrowUpRight size={15}/>:<ArrowDownRight size={15}/>} {pct(quote.changePercent)}</>}</span></div>
     <div className="global-equities-native-price">Cotação original: {money(quote.price,quote.currency)} · Câmbio de referência: {selectedRate==null?'indisponível':selectedRate.toFixed(5)+' BRL por '+quote.currency} · {fxRates[quote.currency]?.date?('taxa atualizada '+date(fxRates[quote.currency].date)):'sem taxa diária publicada'}</div>
     <div className="global-equities-chart-head"><span>Histórico em reais · {range.toUpperCase()}</span><div>{[['1mo','1M'],['3mo','3M'],['6mo','6M'],['1y','1A'],['5y','5A'],['max','Máx.']].map(([v,l])=><button key={v} type="button" className={range===v?'active':''} onClick={()=>setRange(v)}>{l}</button>)}</div></div>
     <div className="global-equities-chart">{quote.points.length&&fxRate!=null?<ResponsiveContainer width="100%" height="100%"><AreaChart data={quote.points.map(p=>({...p,close:p.close*fxRate}))}><defs><linearGradient id="globalEquitiesFillBRL" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9270e8" stopOpacity={0.3}/><stop offset="100%" stopColor="#9270e8" stopOpacity={0.02}/></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="date" tickFormatter={v=>new Date(v).toLocaleDateString('pt-BR',{month:'short',year:'2-digit'})} minTickGap={32}/><YAxis domain={['auto','auto']} width={72} tickFormatter={v=>money(Number(v),'BRL')}/><Tooltip labelFormatter={v=>date(String(v))} formatter={v=>[money(Number(v),'BRL'),'Preço de referência']}/><Area type="monotone" dataKey="close" stroke="#9270e8" fill="url(#globalEquitiesFillBRL)" strokeWidth={2} dot={false}/></AreaChart></ResponsiveContainer>:<p>{detailLoading?'Consultando histórico…':'Histórico ou câmbio indisponível para o período.'}</p>}</div>
     <div className="global-equities-metrics"><Metric label="Fechamento anterior" value={quote.previousClose==null||fxRate==null?'—':money(quote.previousClose*fxRate,'BRL')}/><Metric label="Máxima do dia" value={quote.dayHigh==null||fxRate==null?'—':money(quote.dayHigh*fxRate,'BRL')}/><Metric label="Mínima do dia" value={quote.dayLow==null||fxRate==null?'—':money(quote.dayLow*fxRate,'BRL')}/><Metric label="Volume" value={compact(quote.volume)}/><Metric label="Máxima 52 semanas" value={quote.fiftyTwoWeekHigh==null||fxRate==null?'—':money(quote.fiftyTwoWeekHigh*fxRate,'BRL')}/><Metric label="Mínima 52 semanas" value={quote.fiftyTwoWeekLow==null||fxRate==null?'—':money(quote.fiftyTwoWeekLow*fxRate,'BRL')}/></div>
    </>}
    {detailLoading&&!quote&&<p className="global-equities-state">Consultando cotação…</p>}
    {error&&!quote&&<p className="global-equities-error" role="alert">{error}</p>}
    {fxRate==null&&quote&&<p className="global-equities-error" role="status">Câmbio não confirmado; o valor convertido em reais não será estimado.</p>}
    <div className="global-equities-data-note"><ShieldCheck size={15}/><span>Fonte: {quote?.source??'Yahoo Finance Chart'}. Referência da cotação: {date(quote?.asOf)}. A atualização automática ocorre a cada 60 segundos enquanto o painel está aberto; a fonte pode atrasar e não é um feed executável em tempo real. A conversão cambial usa taxa de referência do Frankfurter, não câmbio de corretora.</span></div>
    <div className="global-equities-actions"><Link href={quote?('/investor?symbol='+encodeURIComponent(selectedAsset.symbol)+'&currency='+quote.currency+'&name='+encodeURIComponent(selectedAsset.name)+'&price='+quote.price):'/investor'}><Activity size={14}/> Registrar na carteira</Link></div>
    {quote&&fxRate!=null&&<GlobalEquitiesResearch key={selectedAsset.symbol} symbol={selectedAsset.symbol} currency={quote.currency} price={quote.price} fxRate={fxRate} instrumentType={selectedAsset.instrumentType??'Ação/ADR'}/>}
   </div>
  </DetailDrawer>}
  <p className="global-equities-disclaimer">Valores de apresentação em reais. Ações e ETFs listados no exterior mantêm moeda, bolsa e preço originais para registro correto das operações. A taxa cambial de referência pode ser diferente da taxa efetiva da corretora. Dados de mercado de terceiros, sujeitos a atraso e disponibilidade; não são recomendação nem ordem de negociação.</p>
 </div>;
}

function brlPrice(q:Quote|undefined,rates:Record<string,{rate:number}>){if(!q)return null;const rate=q.currency==='BRL'?1:rates[q.currency]?.rate;return rate?q.price*rate:null;}
function Metric({label,value}:{label:string;value:string}){return <div><span>{label}</span><strong>{value}</strong></div>}
