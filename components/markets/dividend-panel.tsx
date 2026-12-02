'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, Calculator, RefreshCw, TrendingUp } from 'lucide-react';

type Event = { type: string; value: number; currency: string; approvalDate: string|null; exDate: string|null; paymentDate: string|null; recordDate: string|null; status: 'paid'|'scheduled'|'announced'|'unknown'; source: string };
type Payload = { status: string; events?: Event[]; annualTotals?: Record<string,number>; dividendYield12m?: number|null; total12mPerUnit?: number|null; checkedAt?: string; source?: string; sourceUrl?: string; methodology?: string; message?: string };
const money=(value:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const date=(value:string|null)=>value?new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z')):'Não divulgada';
const number=(value:number)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(value);

export function DividendPanel({symbol,assetClass,price}:{symbol:string;assetClass:'equity'|'fii';price:number|null}){
  const [data,setData]=useState<Payload|null>(null);
  const [loading,setLoading]=useState(true);
  const [amount,setAmount]=useState('10000');
  const [quantity,setQuantity]=useState('');
  const [mode,setMode]=useState<'amount'|'quantity'>('amount');
  const [activeTab,setActiveTab]=useState<'payments'|'simulator'>('payments');
  const [error,setError]=useState('');
  const load=useCallback(async()=>{
    setLoading(true);setError('');
    try{const response=await fetch('/api/market-data/dividends?symbol='+encodeURIComponent(symbol)+'&class='+assetClass,{cache:'no-store'});const payload=await response.json() as Payload;if(!response.ok)throw new Error(payload.message||'Proventos indisponíveis.');setData(payload);if(payload.message)setError(payload.message);}
    catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível consultar os proventos.');setData(null);}
    finally{setLoading(false);}
  },[symbol,assetClass]);
  useEffect(()=>{void load();},[load]);
  useEffect(()=>{const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void load();},86400000);return()=>window.clearInterval(timer);},[load]);
  const events=data?.events??[];
  const incomeEvents=events.filter(e=>/DIVIDENDO|JCP|JRS CAP|RENDIMENTO/i.test(e.type));
  const currentYear=new Date().getFullYear();
  const paid12m=useMemo(()=>incomeEvents.filter(e=>e.paymentDate&&e.paymentDate>=new Date(Date.now()-365*86400000).toISOString().slice(0,10)&&e.paymentDate<=new Date().toISOString().slice(0,10)).reduce((sum,e)=>sum+e.value,0),[incomeEvents]);
  const perUnit12m=data?.total12mPerUnit??paid12m;
  const units=mode==='quantity'?Math.max(0,Number(quantity)||0):(price&&price>0?Math.max(0,Number(amount)||0)/price:0);
  const estimate=units*perUnit12m;
  const monthly=estimate/12;
  const future=incomeEvents.filter(e=>e.paymentDate&&e.paymentDate>=new Date().toISOString().slice(0,10));
  const yearEvents=incomeEvents.filter(e=>(e.paymentDate??e.exDate??'').startsWith(String(currentYear))||(e.paymentDate??e.exDate??'').startsWith(String(currentYear-1)));
  const annualTotal=(year:number)=>yearEvents.filter(e=>(e.paymentDate??e.exDate??'').startsWith(String(year))).reduce((sum,e)=>sum+e.value,0);
  return <section className="dividend-panel">
    <div className="dividend-heading"><div><span className="equities-kicker">PROVENTOS DO ATIVO</span><h3>Dividendos e pagamentos</h3><p>Histórico, calendário anunciado e simulação por ação/cota.</p></div><button type="button" onClick={()=>void load()} disabled={loading} aria-label="Atualizar proventos"><RefreshCw size={15} className={loading?'equities-spin':''}/></button></div>
    <div className="dividend-tabs" role="tablist" aria-label="Seções de proventos">
      <button type="button" role="tab" aria-selected={activeTab==='payments'} className={activeTab==='payments'?'active':''} onClick={()=>setActiveTab('payments')}><CalendarDays size={14}/> Dividendos e pagamentos</button>
      <button type="button" role="tab" aria-selected={activeTab==='simulator'} className={activeTab==='simulator'?'active':''} onClick={()=>setActiveTab('simulator')}><Calculator size={14}/> Simulador</button>
    </div>
    {loading?<div className="dividend-state"><RefreshCw size={16} className="equities-spin"/> Consultando histórico de proventos…</div>:error?<div className="dividend-state">{error}</div>:<>
      {activeTab==='payments'?<>
        <div className="dividend-stats">
          <div><span>Proventos por unidade · últimos 12m</span><strong>{money(perUnit12m)}</strong></div>
          <div><span>DY 12m informado pela fonte</span><strong>{data?.dividendYield12m!=null?number(data.dividendYield12m*100)+'%':'—'}</strong></div>
          <div><span>Pagamentos anunciados</span><strong>{future.length}</strong></div>
        </div>
        <div className="dividend-calendar">
          <div className="dividend-calendar-heading"><span><CalendarDays size={16}/> Calendário e histórico</span><small>2025 e {currentYear}</small></div>
          <div className="dividend-year-totals"><div><span>Total por unidade em 2025</span><strong>{money(annualTotal(currentYear-1))}</strong></div><div><span>Total por unidade em {currentYear}</span><strong>{money(annualTotal(currentYear))}</strong></div></div>
          {yearEvents.length?yearEvents.map((event,index)=><div className="dividend-event" key={event.paymentDate+'-'+event.exDate+'-'+index}>
            <div className="dividend-event-date"><strong>{date(event.paymentDate)}</strong><small>{event.status==='paid'?'Pago':event.status==='scheduled'?'Agendado':event.status==='announced'?'Anunciado':'Data pendente'}</small></div>
            <div className="dividend-event-main"><strong>{event.type}</strong><small>Data-com/ex: {date(event.exDate)}{event.approvalDate?' · aprovado em '+date(event.approvalDate):''}</small></div>
            <strong className="dividend-event-value">{money(event.value)} <small>/ unidade</small></strong>
          </div>):<div className="dividend-state">Nenhum evento de 2025 ou {currentYear} retornado pela fonte.</div>}
          {future.length>0&&<p className="dividend-upcoming"><TrendingUp size={14}/> Próximos pagamentos anunciados: {future.length}. Confira as datas acima.</p>}
        </div>
      </>:<div className="dividend-simulator">
        <div className="dividend-simulator-title"><span><Calculator size={16}/> Simulador de proventos</span><small>Estimativa baseada nos últimos 12 meses</small></div>
        <div className="dividend-mode"><button type="button" className={mode==='amount'?'active':''} onClick={()=>setMode('amount')}>Valor a investir</button><button type="button" className={mode==='quantity'?'active':''} onClick={()=>setMode('quantity')}>Quantidade</button></div>
        {mode==='amount'?<label>Valor que pretende investir (R$)<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value.replace(',','.'))} placeholder="Ex.: 10000"/></label>:<label>Quantidade de {assetClass==='fii'?'cotas':'ações'}<input inputMode="numeric" value={quantity} onChange={e=>setQuantity(e.target.value.replace(/[^0-9]/g,''))} placeholder="Ex.: 100"/></label>}
        <div className="dividend-results">
          <div><span>Unidades estimadas</span><strong>{number(units)}</strong></div>
          <div><span>Por ano (histórico 12m)</span><strong>{money(estimate)}</strong></div>
          <div><span>Média mensal equivalente</span><strong>{money(monthly)}</strong></div>
        </div>
        <p>{price&&price>0?'Preço usado para estimar a quantidade: '+money(price)+'.':'Preço atual indisponível; informe a quantidade para simular.'} A média mensal é uma divisão matemática do histórico anual, não significa que o ativo pague todo mês. JCP é exibido pelo valor bruto informado pela fonte.</p>
        <div className="dividend-projection"><strong>Pagamentos futuros anunciados</strong>{future.length?future.map((event,index)=><div key={'future-'+index}><span>{date(event.paymentDate)} · {event.type}</span><strong>{money(event.value*units)}</strong></div>):<small>Nenhum pagamento futuro confirmado pela fonte neste momento.</small>}</div>
      </div>}
      <p className="dividend-source">Fonte: <a href={data?.sourceUrl??'https://dadosb3.com/api'} target="_blank" rel="noreferrer">{data?.source??'Dados B3'}</a> · consultado em {data?.checkedAt?new Date(data.checkedAt).toLocaleString('pt-BR'):'—'}. Atualização automática diária quando os detalhes do ativo estão abertos. {data?.methodology}</p>
    </>}
  </section>;
}
