'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BookmarkCheck, ExternalLink, RefreshCw, Star } from 'lucide-react';

type WatchItem = { id:string; symbol:string; company_name:string; exchange:string; display_order:number; created_at:string };
type Quote = { symbol:string; name:string; price:number; currency:string; changePercent:number|null; asOf:string|null; source:string };
type FxRate = { rate:number; date:string };
type WatchPayload = { items?:WatchItem[]; message?:string };
type QuotesPayload = { data?:Quote[]; missingSymbols?:string[]; message?:string };
type FxPayload = { results?:Array<{rate:number;date:string}>; message?:string };

const brl = (value:number) => new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:2}).format(value);
const percent = (value:number|null) => value==null?'—':(value>0?'+':'')+value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';

export function GlobalEquityFavoritesPanel(){
  const [items,setItems]=useState<WatchItem[]>([]);
  const [quotes,setQuotes]=useState<Record<string,Quote>>({});
  const [rates,setRates]=useState<Record<string,FxRate>>({});
  const [authRequired,setAuthRequired]=useState(false);
  const [loading,setLoading]=useState(true);
  const [refreshing,setRefreshing]=useState(false);
  const [message,setMessage]=useState('');
  const [updatedAt,setUpdatedAt]=useState('');

  const loadFavorites=useCallback(async()=>{
    setLoading(true);setMessage('');
    try{
      const response=await fetch('/api/global-equities/watchlist',{cache:'no-store'});
      const payload=await response.json() as WatchPayload;
      if(response.status===401){setAuthRequired(true);setItems([]);return;}
      if(!response.ok)throw new Error(payload.message||'Não foi possível carregar seus favoritos.');
      setAuthRequired(false);
      setItems((payload.items??[]).sort((a,b)=>a.display_order-b.display_order));
    }catch(error){setMessage(error instanceof Error?error.message:'Falha ao carregar sua observação.');}
    finally{setLoading(false);}
  },[]);

  const refreshQuotes=useCallback(async(silent=false)=>{
    if(!items.length){setQuotes({});setRates({});return;}
    if(!silent)setRefreshing(true);
    try{
      const batches:string[][]=[];
      for(let index=0;index<items.length;index+=10)batches.push(items.slice(index,index+10).map(item=>item.symbol));
      const responses=await Promise.all(batches.map(async symbols=>{
        const response=await fetch('/api/global-equities?symbols='+encodeURIComponent(symbols.join(','))+'&range=1mo',{cache:'no-store'});
        const payload=await response.json() as QuotesPayload;
        if(!response.ok)throw new Error(payload.message||'Cotações globais indisponíveis.');
        return payload;
      }));
      const nextQuotes=Object.fromEntries(responses.flatMap(payload=>payload.data??[]).map(quote=>[quote.symbol,quote]));
      setQuotes(nextQuotes);
      const currencies=[...new Set(Object.values(nextQuotes).map(quote=>quote.currency).filter(currency=>currency&&currency!=='BRL'))];
      const fxResults=await Promise.all(currencies.map(async currency=>{
        try{
          const response=await fetch('/api/market-data/fx?base='+encodeURIComponent(currency)+'&quotes=BRL',{cache:'no-store'});
          const payload=await response.json() as FxPayload;
          const first=payload.results?.[0];
          return response.ok&&first?{currency,value:{rate:first.rate,date:first.date}}:null;
        }catch{return null;}
      }));
      setRates(Object.fromEntries(fxResults.filter((row):row is {currency:string;value:FxRate}=>row!==null).map(row=>[row.currency,row.value])));
      setUpdatedAt(new Date().toISOString());
      const missing=responses.flatMap(payload=>payload.missingSymbols??[]);
      setMessage(missing.length?'Sem cotação de referência para: '+missing.join(', ')+'.':'');
    }catch(error){setMessage(error instanceof Error?error.message:'Não foi possível atualizar as cotações.');}
    finally{if(!silent)setRefreshing(false);}
  },[items]);

  useEffect(()=>{void loadFavorites();},[loadFavorites]);
  useEffect(()=>{
    if(!items.length)return;
    void refreshQuotes(true);
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refreshQuotes(true);},60_000);
    return()=>window.clearInterval(timer);
  },[items,refreshQuotes]);

  const removeFavorite=async(symbol:string)=>{
    try{
      const response=await fetch('/api/global-equities/watchlist?symbol='+encodeURIComponent(symbol),{method:'DELETE'});
      const payload=await response.json() as {message?:string};
      if(!response.ok)throw new Error(payload.message||'Não foi possível remover o favorito.');
      setItems(current=>current.filter(item=>item.symbol!==symbol));
    }catch(error){setMessage(error instanceof Error?error.message:'Não foi possível remover o favorito.');}
  };

  return <section className="global-account-watchlist panel" aria-labelledby="global-account-watchlist-title">
    <div className="global-account-watchlist-head">
      <div className="global-account-watchlist-title">
        <span className="global-account-watchlist-icon"><Star size={17}/></span>
        <div><span className="eyebrow">SUA CONTA · ATIVOS GLOBAIS</span><h2 id="global-account-watchlist-title">Minha observação <span>{items.length}</span></h2><p>Seus ativos internacionais favoritos, sincronizados com sua conta.</p></div>
      </div>
      <div className="global-account-watchlist-actions">
        <button type="button" onClick={()=>void refreshQuotes()} disabled={refreshing||!items.length}><RefreshCw size={14} className={refreshing?'global-account-spin':''}/>{refreshing?'Atualizando…':'Atualizar'}</button>
        <Link href="/global-equities">Gerenciar <ExternalLink size={13}/></Link>
      </div>
    </div>
    {loading?<p className="global-account-watchlist-state">Carregando seus favoritos…</p>:
      authRequired?<div className="global-account-watchlist-empty"><Star size={20}/><div><strong>Entre na sua conta para ver sua observação</strong><p>Seus ativos favoritos ficam salvos no seu perfil e disponíveis em outros dispositivos.</p></div><Link href="/login?next=/">Entrar na conta</Link></div>:
      !items.length?<div className="global-account-watchlist-empty"><Star size={20}/><div><strong>Você ainda não selecionou ativos globais</strong><p>Abra Ações globais, marque a estrela dos ativos que deseja acompanhar e eles aparecerão aqui.</p></div><Link href="/global-equities">Explorar ações globais</Link></div>:
      <div className="global-account-watchlist-grid">{items.map(item=>{
        const quote=quotes[item.symbol];
        const rate=quote?.currency==='BRL'?1:quote?rates[quote.currency]?.rate:null;
        const value=quote&&rate?quote.price*rate:null;
        const change=quote?.changePercent;
        return <article className="global-account-watch-card" key={item.id}>
          <div className="global-account-watch-card-top"><div><strong>{item.symbol}</strong><span>{item.company_name}</span></div><button type="button" aria-label={'Remover '+item.symbol+' dos favoritos'} title="Remover dos favoritos" onClick={()=>void removeFavorite(item.symbol)}><BookmarkCheck size={16}/></button></div>
          <strong className="global-account-watch-price">{value==null?'Cotação indisponível':brl(value)}</strong>
          <span className={'global-account-watch-change '+(change==null?'neutral':change>0?'positive':change<0?'negative':'neutral')}>{change==null?'Variação não informada':<>{change>0?<ArrowUpRight size={14}/>:change<0?<ArrowDownRight size={14}/>:null}{percent(change)}</>}</span>
          <div className="global-account-watch-meta"><span>{item.exchange}</span><span>{quote?.asOf?new Date(quote.asOf).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Aguardando cotação'}</span></div>
          <Link href="/global-equities" className="global-account-watch-link">Abrir análise do ativo <ExternalLink size={12}/></Link>
        </article>;
      })}</div>}
    {message&&<p className="global-account-watch-message" role="status">{message}</p>}
    <div className="global-account-watch-foot"><span>Cotações de referência de provedores externos; podem ter atraso e não são preços executáveis.</span><span>{updatedAt?'Atualizado '+new Date(updatedAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'Atualização automática a cada minuto'}</span></div>
  </section>;
}
