'use client';
import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
type AssetClass='equity'|'fii'|'crypto';
type Quote={symbol:string;name:string;price:number;currency:string;changePercent?:number;asOf?:string;delayedMinutes?:number;source:string;status:string};
type Result={quotes:Quote[];error:string;checkedAt:string};
const groups:Array<{id:AssetClass;label:string;symbols:string}>=[{id:'equity',label:'Ações',symbols:'PETR4,VALE3,ITUB4'},{id:'fii',label:'FIIs',symbols:'MXRF11,HGLG11'},{id:'crypto',label:'Cripto',symbols:'BTC,ETH,SOL'}];
const formatPrice=(value:number,currency:string)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency,maximumFractionDigits:currency==='BRL'?2:4}).format(value);
const formatDate=(value?:string)=>value?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value)):'Horário não informado';
export function MarketOverview(){
 const [active,setActive]=useState<AssetClass>('equity');
 const [data,setData]=useState<Record<AssetClass,Result>>({equity:{quotes:[],error:'',checkedAt:''},fii:{quotes:[],error:'',checkedAt:''},crypto:{quotes:[],error:'',checkedAt:''}});
 const [loading,setLoading]=useState(false);
 const [lastRefresh,setLastRefresh]=useState('');
 const refresh=useCallback(async(silent=false)=>{
  if(!silent)setLoading(true);
  const entries=await Promise.all(groups.map(async group=>{
   try{
    const response=await fetch('/api/market-data/quotes?class='+group.id+'&symbols='+encodeURIComponent(group.symbols),{cache:'no-store'});
    const payload=await response.json();
    if(!response.ok)throw new Error(payload.message||'Fonte indisponível');
    return [group.id,{quotes:Array.isArray(payload.results)?payload.results:[],error:'',checkedAt:payload.checkedAt||''}] as const;
   }catch(error){return [group.id,{quotes:[],error:error instanceof Error?error.message:'Falha na consulta',checkedAt:''}] as const;}
  }));
  setData(previous=>({...previous,...Object.fromEntries(entries)}));
  setLastRefresh(new Date().toISOString());if(!silent)setLoading(false);
 },[]);
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh(true)},60_000);return()=>window.clearInterval(timer)},[refresh]);
 const current=data[active];
 const selected=groups.find(group=>group.id===active)!;
 return <section className="market-overview panel">
  <div className="market-overview-head"><div><span className="eyebrow">MERCADO · COTAÇÕES DE REFERÊNCIA</span><h2>Ativos em acompanhamento</h2><p>Dados de provedores externos, com atraso e moeda identificados.</p></div><button className="market-overview-refresh" type="button" onClick={()=>void refresh()} disabled={loading}><RefreshCw size={14}/>{loading?'Atualizando':'Atualizar'}</button></div>
  <div className="market-overview-tabs" role="tablist" aria-label="Classe de ativos">{groups.map(group=><button key={group.id} type="button" role="tab" aria-selected={active===group.id} className={active===group.id?'selected':''} onClick={()=>setActive(group.id)}>{group.label}</button>)}</div>
  {loading&&!current.quotes.length?<p className="market-overview-state">Consultando provedores…</p>:null}
  {current.error?<p className="market-overview-error" role="status">{current.error}. Consulte o módulo {selected.label} para verificar cobertura e disponibilidade.</p>:null}
  {!loading&&!current.error&&!current.quotes.length?<p className="market-overview-state">Nenhuma cotação retornada para esta seleção. Os dados não são estimados nem preenchidos artificialmente.</p>:null}
  {current.quotes.length>0?<div className="market-overview-grid">{current.quotes.map(quote=><article className="market-overview-quote" key={quote.symbol}>
   <div className="market-overview-symbol"><strong>{quote.symbol}</strong><small>{quote.name}</small></div>
   <div className="market-overview-value"><strong>{formatPrice(quote.price,quote.currency)}</strong><span className={quote.changePercent===undefined?'neutral':quote.changePercent>=0?'positive':'negative'}>{quote.changePercent===undefined?'Variação indisponível':<>{quote.changePercent>=0?<TrendingUp size={12}/>:<TrendingDown size={12}/>} {quote.changePercent>=0?'+':''}{quote.changePercent.toFixed(2)}%</>}</span></div>
   <div className="market-overview-meta"><span>{quote.source}{quote.delayedMinutes?' · atraso ~'+quote.delayedMinutes+' min':''}</span><span>{formatDate(quote.asOf)}</span></div>
  </article>)}</div>:null}
  <div className="market-overview-foot"><span>Última consulta: {lastRefresh?formatDate(lastRefresh):'—'}</span><span>Valores informativos; não representam preço executável nem recomendação.</span></div>
 </section>;
}
