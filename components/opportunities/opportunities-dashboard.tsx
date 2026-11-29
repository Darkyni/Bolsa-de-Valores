'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, AlertTriangle, ArrowUpRight, RefreshCw, ShieldCheck, Clock3, X, ChevronRight } from 'lucide-react';

type Opportunity = {symbol:string;name:string;price:number|null;currency:string;score:number|null;changePercent:number|null;volume:number|null;thesis:string[];risks:string[];source:string;asOf:string|null;metrics:Record<string,string|number|null>};
type Category = {id:string;name:string;status:string;items:Opportunity[];source?:string;sourceUrl?:string;asOf?:string;method?:string;message?:string};
type Payload = {generatedAt:string;categories:Category[];horizons:{short:string;medium:string;long:string};disclaimer:string;errors:string[]};
const money=(value:number|null,currency:string)=>value===null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:currency==='USD'?'USD':'BRL',maximumFractionDigits:2}).format(value);
const date=(value?:string|null)=>{if(!value)return 'Data não informada';const d=new Date(value);return Number.isNaN(d.getTime())?value:d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});};
const categoryLabels:[string,string][]=[['all','Todas'],['equities','Ações'],['fiis','FIIs'],['crypto','Cripto'],['fixedIncome','Renda fixa'],['funds','Fundos']];

export function OpportunitiesDashboard(){
 const [data,setData]=useState<Payload|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [selected,setSelected]=useState('all');
 const [updated,setUpdated]=useState('');
 const [active,setActive]=useState<{category:Category;item:Opportunity}|null>(null);
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{const response=await fetch('/api/opportunities',{cache:'no-store'});const payload=await response.json();if(!response.ok)throw new Error(payload.message??'Não foi possível atualizar as oportunidades.');setData(payload);setUpdated(new Date().toISOString());}
  catch(e){setError(e instanceof Error?e.message:'Falha ao carregar oportunidades.');}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();const id=window.setInterval(()=>void load(),15*60*1000);return()=>window.clearInterval(id);},[load]);
 useEffect(()=>{if(!active)return;const close=(event:KeyboardEvent)=>{if(event.key==='Escape')setActive(null);};window.addEventListener('keydown',close);return()=>window.removeEventListener('keydown',close);},[active]);
 const categories=useMemo(()=>data?.categories.filter(x=>selected==='all'||x.id===selected)??[],[data,selected]);
 const detailPanel=active&&typeof document!=='undefined'?createPortal(
  <div className="opportunity-detail-layer">
   <button type="button" className="opportunity-detail-backdrop" aria-label="Fechar detalhes da oportunidade" onClick={()=>setActive(null)}/>
   <aside className="opportunity-detail-panel" role="dialog" aria-modal="true" aria-labelledby="opportunity-detail-title">
    <header className="opportunity-detail-head"><div><span>ANÁLISE DA OPORTUNIDADE</span><h2 id="opportunity-detail-title">{active.item.name}</h2><small>{active.item.symbol} · {active.category.name}</small></div><button type="button" onClick={()=>setActive(null)} aria-label="Fechar painel"><X size={20}/></button></header>
    <div className="opportunity-detail-content">
     <div className="opportunity-detail-summary">
      <div><small>{active.category.id==='fixedIncome'?'Taxa de venda':'Preço observado'}</small><strong>{active.category.id==='fixedIncome'?String(active.item.metrics['Taxa de venda (% a.a.)']??'—')+'% a.a.':money(active.item.price,active.item.currency)}</strong></div>
      <div><small>Índice do radar</small><strong>{active.item.score===null?'Não aplicável':active.item.score+'/100'}</strong></div>
      <div><small>Variação observada</small><strong>{active.item.changePercent===null?'—':(active.item.changePercent>0?'+':'')+active.item.changePercent.toFixed(2)+'%'}</strong></div>
     </div>
     <section><h3>Por que entrou no radar</h3>{(active.item.thesis?.length?active.item.thesis:['A fonte não forneceu justificativa detalhada para este ativo.']).map((line,i)=><p key={i}>{line}</p>)}</section>
     <section><h3>Riscos e pontos de atenção</h3>{(active.item.risks?.length?active.item.risks:['Riscos específicos ainda não foram detalhados pela fonte.']).map((line,i)=><p className="opportunity-risk-line" key={i}><AlertTriangle size={14}/>{line}</p>)}</section>
     <section><h3>Indicadores disponíveis</h3><dl className="opportunity-metrics">{Object.entries(active.item.metrics??{}).filter(([,v])=>v!==null&&v!==undefined&&v!=='').map(([key,value])=><div key={key}><dt>{key}</dt><dd>{typeof value==='number'?new Intl.NumberFormat('pt-BR',{maximumFractionDigits:2}).format(value):String(value)}</dd></div>)}</dl>{Object.keys(active.item.metrics??{}).length===0&&<p>Não há indicadores adicionais disponíveis.</p>}</section>
     <section className="opportunity-origin"><h3>Origem e atualização</h3><p><strong>Fonte:</strong> {active.item.source||active.category.source||'Não informada'}</p><p><strong>Referência:</strong> {date(active.item.asOf??active.category.asOf)}</p>{active.category.method&&<p><strong>Critério:</strong> {active.category.method}</p>}{active.category.sourceUrl&&<a href={active.category.sourceUrl} target="_blank" rel="noreferrer">Abrir fonte original <ArrowUpRight size={14}/></a>}</section>
     <p className="opportunity-detail-disclaimer">Este destaque é um filtro quantitativo limitado aos dados disponíveis. Não representa recomendação personalizada nem previsão de rentabilidade.</p>
    </div>
    <footer className="opportunity-detail-footer"><button type="button" onClick={()=>setActive(null)}>Fechar análise</button></footer>
   </aside>
  </div>,document.body):null;
 return <div className="opportunities-dashboard">
  <div className="opportunities-toolbar"><div><span className="opportunities-live-dot"/><span>Radar de mercado</span><small>Atualização automática a cada 15 minutos</small></div><button type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={15} className={loading?'opportunities-spin':''}/>{loading?'Atualizando':'Atualizar agora'}</button></div>
  <div className="opportunities-filters">{categoryLabels.map(([id,label])=><button key={id} type="button" className={selected===id?'active':''} onClick={()=>setSelected(id)}>{label}</button>)}</div>
  {error&&<div className="opportunities-error"><AlertTriangle size={17}/>{error}</div>}
  {loading&&!data?<div className="opportunities-loading"><RefreshCw size={20} className="opportunities-spin"/>Consultando fontes de mercado…</div>:null}
  {data&&<div className="opportunities-results">
   <div className="opportunities-update"><span>Consulta concluída: {date(updated)}</span><span>Referência dos provedores: {date(data.generatedAt)}</span></div>
   {categories.map(category=><section className="opportunities-category" key={category.id}>
    <div className="opportunities-category-head"><div><h2>{category.name}</h2><p>{category.source??'Fonte ainda não validada'}</p></div><span>{category.items?.length??0} destaques</span></div>
    {category.items?.length>0?<div className="opportunity-cards">{category.items.map((item,index)=><article className="opportunity-card" key={item.symbol}>
     <div className="opportunity-card-rank">#{index+1}</div><div className="opportunity-card-main"><strong>{item.name}</strong><small>{item.symbol}</small><p>{item.thesis?.[0]??'Ativo selecionado pelos dados disponíveis no radar.'}</p></div>
     <div className="opportunity-card-value"><strong>{category.id==='fixedIncome'?String(item.metrics['Taxa de venda (% a.a.)']??'—')+'% a.a.':money(item.price,item.currency)}</strong><small>{item.score===null?'Sem pontuação':'Radar '+item.score+'/100'}</small></div>
     <button type="button" className="opportunity-detail-trigger" onClick={()=>setActive({category,item})}>Ver análise <ChevronRight size={15}/></button>
    </article>)}</div>:<div className="opportunities-empty"><AlertTriangle size={17}/><div><strong>{category.status==='insufficient_data'?'Dados insuficientes para classificar':'Nenhuma oportunidade validada nesta consulta'}</strong><p>{category.message??category.method??'A fonte não retornou dados suficientes. O sistema não preenche lacunas com estimativas.'}</p></div></div>}
    {category.method&&<p className="opportunities-method-note">Método: {category.method}</p>}
   </section>)}
   <section className="opportunities-horizons-live"><div className="opportunities-category-head"><div><h2>Horizontes de investimento</h2><p>O que os dados atuais permitem afirmar</p></div></div><div className="opportunities-horizon-grid">
    <article><Clock3 size={17}/><strong>Curto prazo</strong><span>Radar atual</span><p>{data.horizons.short}</p></article><article><Activity size={17}/><strong>Médio prazo</strong><span>Sem ranking confiável</span><p>{data.horizons.medium}</p></article><article><ShieldCheck size={17}/><strong>Longo prazo</strong><span>Sem ranking confiável</span><p>{data.horizons.long}</p></article>
   </div></section>
   <p className="opportunities-disclaimer">{data.disclaimer}</p>
  </div>}
  {detailPanel}
 </div>;
}
