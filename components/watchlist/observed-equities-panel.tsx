'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Bookmark, ExternalLink, RefreshCw, TrendingUp } from 'lucide-react';

type Item = { id:string; symbol:string; name:string; category:string; note:string; createdAt:string };
type Quote = { symbol:string; name:string; price:number; currency:string; changePercent?:number; source:string; status:string; asOf?:string };
const KEY = 'finance-intelligence-watchlist-v1';
const money = (value:number, currency='BRL') => new Intl.NumberFormat('pt-BR',{style:'currency',currency,maximumFractionDigits:2}).format(value);
const percent = (value:number) => (value>0?'+':'')+value.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';

export function ObservedEquitiesPanel() {
  const [items,setItems] = useState<Item[]>([]);
  const [quotes,setQuotes] = useState<Record<string,Quote>>({});
  const [ready,setReady] = useState(false);
  const [loading,setLoading] = useState(false);
  const [updatedAt,setUpdatedAt] = useState('');
  const [error,setError] = useState('');

  const sync = useCallback(() => {
    try {
      const parsed:unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
      setItems(Array.isArray(parsed) ? parsed.filter((x):x is Item => Boolean(x && typeof x.id==='string' && typeof x.symbol==='string' && typeof x.name==='string' && x.category==='Ação')) : []);
      setError('');
    } catch { setError('Não foi possível ler sua lista de observação neste navegador.'); }
  }, []);

  const refresh = useCallback(async (silent=false) => {
    const symbols = items.map(item=>item.symbol).filter(Boolean);
    if (!symbols.length) { setQuotes({}); return; }
    if (!silent) setLoading(true);
    const next:Record<string,Quote> = {};
    const missing:string[] = [];
    try {
      for(let i=0;i<symbols.length;i+=10) {
        const batch=symbols.slice(i,i+10);
        const response=await fetch('/api/market-data/quotes?class=equity&symbols='+encodeURIComponent(batch.join(',')),{cache:'no-store'});
        const payload=await response.json();
        if(!response.ok) throw new Error(payload.message||'Não foi possível consultar as cotações agora.');
        for(const quote of payload.results??[]) if(typeof quote.price==='number'&&Number.isFinite(quote.price)) next[quote.symbol]=quote;
        missing.push(...(payload.missingSymbols??[]));
      }
      setQuotes(current=>({...current,...next}));
      setUpdatedAt(new Date().toISOString());
      setError(missing.length ? 'Sem cotação disponível para: '+missing.join(', ')+'.' : '');
    } catch(cause) {
      setError(cause instanceof Error?cause.message:'Falha ao atualizar as cotações.');
    } finally { if(!silent) setLoading(false); }
  },[items]);

  useEffect(() => {
    sync(); setReady(true);
    window.addEventListener('storage',sync);
    window.addEventListener('finance-watchlist-updated',sync);
    return()=>{window.removeEventListener('storage',sync);window.removeEventListener('finance-watchlist-updated',sync)};
  },[sync]);

  useEffect(() => {
    if(!ready||!items.length) return;
    void refresh(true);
    const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh(true)},60_000);
    return()=>window.clearInterval(timer);
  },[ready,items,refresh]);

  const sorted = useMemo(()=>[...items].sort((a,b)=>a.symbol.localeCompare(b.symbol,'pt-BR')),[items]);

  return <section className="observed-equities-panel" aria-labelledby="observed-equities-title">
    <div className="observed-equities-heading">
      <div className="observed-equities-title">
        <span className="observed-equities-icon"><Bookmark size={17}/></span>
        <div><span className="eyebrow">ACOMPANHAMENTO PESSOAL</span><h2 id="observed-equities-title">Ações em observação <span>{items.length}</span></h2><p>Variação, cotação e informações das empresas que você acompanha.</p></div>
      </div>
      <div className="observed-equities-actions">
        <button type="button" onClick={()=>void refresh()} disabled={loading||!items.length}><RefreshCw size={14} className={loading?'observed-spin':''}/>{loading?'Atualizando…':'Atualizar'}</button>
        <Link href="/watchlist">Gerenciar lista <ExternalLink size={13}/></Link>
      </div>
    </div>
    {!items.length ? <div className="observed-equities-empty"><TrendingUp size={21}/><div><strong>Suas ações favoritas aparecerão aqui</strong><p>Abra Ações brasileiras, escolha uma empresa e selecione “Adicionar à observação”.</p></div><Link href="/equities">Explorar ações</Link></div> :
      <div className="observed-equities-grid">{sorted.map(item=>{
        const quote=quotes[item.symbol]; const change=quote?.changePercent; const positive=typeof change==='number'&&change>0; const negative=typeof change==='number'&&change<0;
        return <article className="observed-equity-card" key={item.id}>
          <div className="observed-equity-top"><div><strong>{item.symbol}</strong><span>{item.name}</span></div><span className="observed-equity-category">B3 · AÇÃO</span></div>
          <div className="observed-equity-price">{quote?money(quote.price,quote.currency||'BRL'):'Cotação indisponível'}</div>
          <div className={'observed-equity-change '+(positive?'positive':negative?'negative':'neutral')}>
            {positive?<ArrowUpRight size={15}/>:negative?<ArrowDownRight size={15}/>:null}
            {typeof change==='number'?percent(change):'Variação não informada'}
          </div>
          <div className="observed-equity-meta"><span>{quote?.source??'Aguardando fonte de cotação'}</span><span>{quote?.status==='delayed'?'Dado com atraso':quote?.status==='indicative'?'Preço indicativo':quote?'Referência do provedor':'—'}</span></div>
          <Link href={'/equities?symbol='+encodeURIComponent(item.symbol)} className="observed-equity-detail">Ver cotação e detalhes <ExternalLink size={13}/></Link>
        </article>;
      })}</div>}
    <div className="observed-equities-foot"><span>Preços de provedores externos; podem ter atraso e não representam cotação executável.</span><span>{updatedAt?'Atualizado '+new Date(updatedAt).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'}):'Atualização automática a cada minuto'}</span></div>
    {error?<p className="observed-equities-error" role="status">{error}</p>:null}
  </section>;
}
