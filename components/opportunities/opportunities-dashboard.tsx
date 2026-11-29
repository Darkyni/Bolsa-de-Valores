'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, ArrowUpRight, RefreshCw, ShieldCheck, Clock3, Sparkles } from 'lucide-react';

type Opportunity = {symbol:string;name:string;price:number|null;currency:string;score:number|null;changePercent:number|null;volume:number|null;thesis:string[];risks:string[];source:string;asOf:string|null;metrics:Record<string,string|number|null>};
type Category = {id:string;name:string;status:string;items:Opportunity[];source?:string;sourceUrl?:string;asOf?:string;method?:string;message?:string};
type Payload = {generatedAt:string;categories:Category[];horizons:{short:string;medium:string;long:string};disclaimer:string;errors:string[]};

const money=(value:number|null,currency:string)=>value===null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:currency==='USD'?'USD':'BRL',maximumFractionDigits:currency==='USD'?2:2}).format(value);
const date=(value?:string|null)=>{if(!value)return 'Data não informada';const d=new Date(value);return Number.isNaN(d.getTime())?value:d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});};

export function OpportunitiesDashboard(){
 const [data,setData]=useState<Payload|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState('');
 const [selected,setSelected]=useState('all');
 const [updated,setUpdated]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{
   const response=await fetch('/api/opportunities',{cache:'no-store'});
   const payload=await response.json();
   if(!response.ok)throw new Error(payload.message??'Não foi possível atualizar as oportunidades.');
   setData(payload);setUpdated(new Date().toISOString());
  }catch(e){setError(e instanceof Error?e.message:'Falha ao carregar oportunidades.');}
  finally{setLoading(false);}
 },[]);
 useEffect(()=>{void load();const id=window.setInterval(()=>void load(),15*60*1000);return()=>window.clearInterval(id);},[load]);
 const categories=useMemo(()=>data?.categories.filter(x=>selected==='all'||x.id===selected)??[],[data,selected]);
 return <div className="opportunities-dashboard">
  <div className="opportunities-toolbar">
   <div><span className="opportunities-live-dot"/><span>Radar de mercado</span><small>Atualização automática a cada 15 minutos</small></div>
   <button type="button" onClick={()=>void load()} disabled={loading}><RefreshCw size={15} className={loading?'opportunities-spin':''}/>{loading?'Atualizando':'Atualizar agora'}</button>
  </div>
  <div className="opportunities-filters">
   {[['all','Todas'],['equities','Ações'],['fiis','FIIs'],['crypto','Cripto'],['fixedIncome','Renda fixa'],['funds','Fundos']].map(([id,label])=><button key={id} type="button" className={selected===id?'active':''} onClick={()=>setSelected(id)}>{label}</button>)}
  </div>
  {error&&<div className="opportunities-error"><AlertTriangle size={17}/>{error}</div>}
  {loading&&!data?<div className="opportunities-loading"><RefreshCw size={20} className="opportunities-spin"/>Consultando fontes de mercado…</div>:null}
  {data&&<div className="opportunities-results">
   <div className="opportunities-update"><span>Consulta concluída: {date(updated)}</span><span>Referência dos provedores: {date(data.generatedAt)}</span></div>
   {categories.map(category=><section className="opportunities-category" key={category.id}>
    <div className="opportunities-category-head"><div><h2>{category.name}</h2><p>{category.source??'Fonte ainda não validada'}</p></div><span>{category.items?.length??0} itens</span></div>
    {category.items?.length>0?<div className="opportunities-table-wrap"><table className="opportunities-table"><thead><tr><th>Ativo</th><th>Preço / taxa</th><th>Variação</th><th>Índice do radar</th><th>Referência</th></tr></thead><tbody>
     {category.items.map(item=><tr key={item.symbol}><td><strong>{item.name}</strong><small>{item.symbol}</small></td><td>{category.id==='fixedIncome'?<><strong>{item.metrics['Taxa de venda (% a.a.)']??'—'}% a.a.</strong><small>{String(item.metrics.Indexador??'Título público')}</small></>:money(item.price,item.currency)}</td><td>{item.changePercent===null?'—':<span className={item.changePercent>=0?'positive':'negative'}>{item.changePercent>0?'+':''}{item.changePercent.toFixed(2)}%</span>}</td><td>{item.score===null?'—':<span className="opportunities-score">{item.score}/100</span>}</td><td>{date(item.asOf??category.asOf)}</td></tr>)}
    </tbody></table></div>:<div className="opportunities-empty"><AlertTriangle size={17}/><div><strong>{category.status==='insufficient_data'?'Dados insuficientes para classificar':'Nenhuma oportunidade validada nesta consulta'}</strong><p>{category.message??category.method??'A fonte não retornou dados suficientes. O sistema não preenche lacunas com estimativas.'}</p></div></div>}
    {category.items?.length>0&&<div className="opportunities-insights">{category.items.slice(0,3).map(item=><article key={item.symbol}><strong>{item.symbol} · leitura do radar</strong><p>{item.thesis?.[0]}</p><small>Riscos: {item.risks?.[0]}</small></article>)}</div>}
    {category.method&&<p className="opportunities-method-note">Método: {category.method}</p>}
    {category.sourceUrl&&<a className="opportunities-source-link" href={category.sourceUrl} target="_blank" rel="noreferrer">Consultar fonte original <ArrowUpRight size={13}/></a>}
   </section>)}
   <section className="opportunities-horizons-live"><div className="opportunities-category-head"><div><h2>Horizontes de investimento</h2><p>O que os dados atuais permitem afirmar</p></div></div><div className="opportunities-horizon-grid">
    <article><Clock3 size={17}/><strong>Curto prazo</strong><span>Radar atual</span><p>{data.horizons.short}</p></article>
    <article><Activity size={17}/><strong>Médio prazo</strong><span>Sem ranking confiável</span><p>{data.horizons.medium}</p></article>
    <article><ShieldCheck size={17}/><strong>Longo prazo</strong><span>Sem ranking confiável</span><p>{data.horizons.long}</p></article>
   </div></section>
   <p className="opportunities-disclaimer">{data.disclaimer}</p>
  </div>}
 </div>;
}
