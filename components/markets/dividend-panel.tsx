'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CalendarDays, CheckCircle2, Clock3, Calculator, RefreshCw, TrendingUp, Wallet } from 'lucide-react';
import './dividend-panel.css';

type Event = { type: string; value: number; currency: string; approvalDate: string|null; exDate: string|null; paymentDate: string|null; recordDate: string|null; status: 'paid'|'scheduled'|'announced'|'unknown'; source: string };
type Payload = { status: string; events?: Event[]; annualTotals?: Record<string,number>; dividendYield12m?: number|null; total12mPerUnit?: number|null; checkedAt?: string; source?: string; sourceUrl?: string; methodology?: string; message?: string };
const money=(value:number)=>new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:2}).format(value);
const date=(value:string|null, long=false)=>value?new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:long?'long':'short',year:'numeric',timeZone:'UTC'}).format(new Date(value+'T12:00:00Z')):'Ainda não divulgada';
const number=(value:number)=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(value);
const today=()=>new Date().toISOString().slice(0,10);
const eventLabel=(type:string)=>/JCP|JRS CAP/i.test(type)?'Juros sobre capital próprio':/RENDIMENTO/i.test(type)?'Rendimento':/DIVIDENDO/i.test(type)?'Dividendo':type;

export function DividendPanel({symbol,assetClass,price}:{symbol:string;assetClass:'equity'|'fii';price:number|null}){
  const [data,setData]=useState<Payload|null>(null);
  const [loading,setLoading]=useState(true);
  const [amount,setAmount]=useState('10000');
  const [quantity,setQuantity]=useState('');
  const [mode,setMode]=useState<'amount'|'quantity'>('amount');
  const [activeTab,setActiveTab]=useState<'calendar'|'history'|'simulator'>('calendar');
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
  const incomeEvents=useMemo(()=>events.filter(e=>/DIVIDENDO|JCP|JRS CAP|RENDIMENTO/i.test(e.type)),[events]);
  const future=incomeEvents.filter(e=>e.paymentDate&&e.paymentDate>=today()).sort((a,b)=>(a.paymentDate??'').localeCompare(b.paymentDate??''));
  const paid=incomeEvents.filter(e=>e.paymentDate&&e.paymentDate<today()).sort((a,b)=>(b.paymentDate??'').localeCompare(a.paymentDate??''));
  const pendingDate=incomeEvents.filter(e=>!e.paymentDate&&e.status!=='paid'&&(e.exDate??'')>=today());
  const currentYear=new Date().getFullYear();
  const annual=(year:number)=>paid.filter(e=>e.paymentDate?.startsWith(String(year))).reduce((sum,e)=>sum+e.value,0);
  const paid12m=paid.filter(e=>e.paymentDate!>new Date(Date.now()-365*86400000).toISOString().slice(0,10)).reduce((sum,e)=>sum+e.value,0);
  const perUnit12m=data?.total12mPerUnit??paid12m;
  const units=mode==='quantity'?Math.max(0,Number(quantity)||0):(price&&price>0?Math.max(0,Number(amount)||0)/price:0);
  const estimate=units*perUnit12m;
  const monthly=estimate/12;
  const unitName=assetClass==='fii'?'cota':'ação';
  return <section className="dividend-panel dividend-redesign">
    <div className="dividend-heading"><div><span className="equities-kicker">RENDA DISTRIBUÍDA PELO ATIVO</span><h3>Dividendos e proventos</h3><p>Veja o que já foi pago, o que está previsto e quanto cada unidade recebeu.</p></div><button type="button" onClick={()=>void load()} disabled={loading} aria-label="Atualizar proventos"><RefreshCw size={15} className={loading?'equities-spin':''}/></button></div>
    <div className="dividend-explainer"><strong>Como ler os valores?</strong><span>O valor em centavos é quanto o ativo paga por <b>cada ação ou cota</b>. Exemplo: R$ 0,50 por cota × 100 cotas = R$ 50,00 recebidos (antes de eventual imposto).</span></div>
    <div className="dividend-tabs" role="tablist" aria-label="Proventos">
      <button type="button" role="tab" aria-selected={activeTab==='calendar'} className={activeTab==='calendar'?'active':''} onClick={()=>setActiveTab('calendar')}><CalendarClock size={14}/> Próximos pagamentos</button>
      <button type="button" role="tab" aria-selected={activeTab==='history'} className={activeTab==='history'?'active':''} onClick={()=>setActiveTab('history')}><CalendarDays size={14}/> Histórico</button>
      <button type="button" role="tab" aria-selected={activeTab==='simulator'} className={activeTab==='simulator'?'active':''} onClick={()=>setActiveTab('simulator')}><Calculator size={14}/> Simular renda</button>
    </div>
    {loading?<div className="dividend-state"><RefreshCw size={16} className="equities-spin"/> Consultando pagamentos…</div>:error?<div className="dividend-state">{error}<button type="button" onClick={()=>void load()}>Tentar novamente</button></div>:<>
      {activeTab==='calendar'&&<div className="dividend-calendar">
        <div className="dividend-summary-strip"><div><span>Pagamentos futuros confirmados</span><strong>{future.length}</strong></div><div><span>Últimos 12 meses · por {unitName}</span><strong>{money(perUnit12m)}</strong></div><div><span>DY 12 meses</span><strong>{data?.dividendYield12m!=null?number(data.dividendYield12m*100)+'%':'Não informado'}</strong></div></div>
        <div className="dividend-section-title"><div><strong>O que vem pela frente</strong><small>Pagamentos com data divulgada pela empresa/fundo</small></div></div>
        {future.length?future.map((event,index)=><article className="dividend-payment-card upcoming" key={'future-'+index}>
          <div className="dividend-payment-icon"><CalendarDays size={18}/></div><div className="dividend-payment-copy"><strong>{date(event.paymentDate,true)}</strong><span>{eventLabel(event.type)}</span><small>{event.exDate?'Data-com/ex: '+date(event.exDate,true):'Data-com/ex não informada'}</small></div><div className="dividend-payment-amount"><strong>{money(event.value)}</strong><small>por {unitName}</small></div>
        </article>):<div className="dividend-empty"><Clock3 size={18}/><div><strong>Nenhum próximo pagamento confirmado</strong><span>{pendingDate.length?'Há eventos anunciados, mas sem data de pagamento definida.':'A fonte não informa pagamentos futuros para este ativo no momento.'}</span></div></div>}
        {pendingDate.length>0&&<div className="dividend-pending-note"><strong>Eventos anunciados sem data de pagamento</strong>{pendingDate.map((event,index)=><p key={'pending-'+index}>{eventLabel(event.type)} · data-com/ex {date(event.exDate,true)} · {money(event.value)} por {unitName}</p>)}</div>}
        <p className="dividend-footnote">A data de pagamento é quando o dinheiro é previsto na conta. A data-com/ex define quem tem direito ao provento. Ter o ativo apenas na data de pagamento não garante o recebimento.</p>
      </div>}
      {activeTab==='history'&&<div className="dividend-calendar">
        <div className="dividend-summary-strip"><div><span>Total pago em {currentYear-1}</span><strong>{money(annual(currentYear-1))}</strong><small>por {unitName}</small></div><div><span>Total pago em {currentYear}</span><strong>{money(annual(currentYear))}</strong><small>por {unitName}</small></div><div><span>Eventos pagos no histórico</span><strong>{paid.length}</strong></div></div>
        <div className="dividend-section-title"><div><strong>Pagamentos realizados</strong><small>Ordenados do mais recente para o mais antigo</small></div></div>
        {paid.length?paid.map((event,index)=><article className="dividend-payment-card" key={'paid-'+index}>
          <div className="dividend-payment-icon paid"><CheckCircle2 size={18}/></div><div className="dividend-payment-copy"><strong>{date(event.paymentDate,true)}</strong><span>{eventLabel(event.type)} · <em>Pago</em></span><small>{event.exDate?'Data-com/ex: '+date(event.exDate,true):'Data-com/ex não informada'}</small></div><div className="dividend-payment-amount"><strong>{money(event.value)}</strong><small>por {unitName}</small></div>
        </article>):<div className="dividend-empty">A fonte não retornou pagamentos anteriores reconhecíveis.</div>}
        <p className="dividend-footnote">Os valores do histórico são por ação/cota, não o total recebido por todos os investidores. JCP é mostrado pelo valor bruto informado pela fonte.</p>
      </div>}
      {activeTab==='simulator'&&<div className="dividend-simulator">
        <div className="dividend-simulator-title"><span><Wallet size={16}/> Quanto esse ativo poderia gerar?</span><small>Projeção baseada nos pagamentos dos últimos 12 meses</small></div>
        <div className="dividend-mode"><button type="button" className={mode==='amount'?'active':''} onClick={()=>setMode('amount')}>Tenho um valor para investir</button><button type="button" className={mode==='quantity'?'active':''} onClick={()=>setMode('quantity')}>Já tenho unidades</button></div>
        {mode==='amount'?<label>Quanto pretende investir?<input inputMode="decimal" value={amount} onChange={e=>setAmount(e.target.value.replace(',','.'))} placeholder="Ex.: 10000"/></label>:<label>Quantas {unitName}s você possui?<input inputMode="decimal" value={quantity} onChange={e=>setQuantity(e.target.value.replace(',','.'))} placeholder="Ex.: 100"/></label>}
        <div className="dividend-results"><div><span>Quantidade estimada</span><strong>{number(units)} {unitName}(s)</strong></div><div><span>Estimativa anual</span><strong>{money(estimate)}</strong></div><div><span>Média mensal equivalente</span><strong>{money(monthly)}</strong></div></div>
        <p>{price&&price>0?'Preço de referência: '+money(price)+' por '+unitName+'.':'Preço indisponível; informe a quantidade.'} A média mensal é apenas o total anual dividido por 12: não significa que o ativo pague todo mês. Valores passados não garantem pagamentos futuros.</p>
        <div className="dividend-projection"><strong>Próximos pagamentos para sua quantidade</strong>{future.length?future.map((event,index)=><div key={'projection-'+index}><span>{date(event.paymentDate,true)} · {eventLabel(event.type)}</span><strong>{money(event.value*units)}</strong></div>):<small>Nenhum pagamento futuro confirmado pela fonte.</small>}</div>
      </div>}
      <p className="dividend-source">Fonte: <a href={data?.sourceUrl??'https://dadosb3.com/api'} target="_blank" rel="noreferrer">{data?.source??'Dados B3'}</a> · consultado em {data?.checkedAt?new Date(data.checkedAt).toLocaleString('pt-BR'):'—'}. Consulta automática diária enquanto o ativo está aberto. {data?.methodology}</p>
    </>}
  </section>;
}
