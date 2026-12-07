'use client';
import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { ExperimentGovernancePanel } from '@/components/intelligence/experiment-governance-panel';
type Evidence = { id:string; type:string; title:string; url?:string; publisher?:string; verification:string; date?:string|null; refs?:Array<{url?:string;publisher?:string;type?:string}> };
type Result = { researchId:string; status:'succeeded'|'partial'; answer:string; evidence:Evidence[]; limitations:string[]; model:string|null };
type Provider = { configured:boolean; provider:string; model:string|null; endpointHost:string|null; supportsGeneration:boolean };
type Hypothesis = { id:string; statement:string; rationale:string; testable_prediction:Record<string,unknown>; assumptions:string[]; confidence_before:number|null; status:string };
export function ResearchWorkbench({ workspaceId }: { workspaceId:string }) {
  const [objective,setObjective]=useState('');
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const [result,setResult]=useState<Result|null>(null);
  const [provider,setProvider]=useState<Provider|null>(null);
  const [hypotheses,setHypotheses]=useState<Hypothesis[]>([]);
  const [hypothesisLoading,setHypothesisLoading]=useState(false);
  const [hypothesisError,setHypothesisError]=useState('');
  const [hypothesisModel,setHypothesisModel]=useState<string|null>(null);
  useEffect(()=>{let active=true;fetch('/api/intelligence/providers',{cache:'no-store'}).then(r=>r.ok?r.json():null).then(data=>{if(active&&data?.provider)setProvider(data.provider);}).catch(()=>{});return()=>{active=false;};},[]);
  async function generateHypotheses(){
    if(!result?.researchId)return;
    setHypothesisLoading(true);setHypothesisError('');setHypotheses([]);
    try{
      const response=await fetch('/api/intelligence/hypotheses/generate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({researchId:result.researchId,workspaceId})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||'Não foi possível gerar hipóteses.');
      setHypotheses((data.hypotheses||[]) as Hypothesis[]);setHypothesisModel(data.model||null);
      if(data.status==='no_hypotheses')setHypothesisError(data.message||'A pesquisa não sustentou hipóteses testáveis.');
    }catch(e){setHypothesisError(e instanceof Error?e.message:'Falha inesperada.');}
    finally{setHypothesisLoading(false);}
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setLoading(true);setError('');setResult(null);
    try{
      const response=await fetch('/api/intelligence/research',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({objective,workspaceId})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.message||'Não foi possível executar a pesquisa.');
      setResult(data as Result);
    }catch(e){setError(e instanceof Error?e.message:'Falha inesperada.');}
    finally{setLoading(false);}
  }
  return <section className="panel" style={{padding:20,marginBottom:20}}>
    <div style={{display:'flex',justifyContent:'space-between',gap:12,alignItems:'center',flexWrap:'wrap'}}>
      <div><span className="eyebrow">RESEARCH AGENT · RAG</span><h2 style={{margin:'6px 0'}}>Pesquisar com a memória do Krypton</h2><p style={{margin:0,color:'var(--muted)'}}>Consulta a memória e as notícias arquivadas; quando configurado, um modelo sintetiza somente as evidências recuperadas.</p></div>
      <span className="intelligence-status">{provider?.configured?provider.model||'Modelo conectado':'Pesquisa textual sem modelo'}</span>
    </div>
    <form onSubmit={submit} style={{display:'grid',gap:12,marginTop:16}}>
      <label htmlFor="krypton-research-objective">Objetivo da pesquisa</label>
      <textarea id="krypton-research-objective" value={objective} onChange={e=>setObjective(e.target.value)} minLength={8} maxLength={1500} required rows={4} placeholder="Ex.: Quais mudanças recentes na indústria de semicondutores aparecem nas fontes arquivadas?"/>
      <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
        <button className="primary-button" type="submit" disabled={loading||objective.trim().length<8}>{loading?'Pesquisando…':'Executar pesquisa'}</button>
        <small style={{color:'var(--muted)'}}>Até 5 pesquisas por espaço a cada 10 minutos.</small>
      </div>
    </form>
    {error?<p role="alert" style={{color:'var(--danger,#d66)'}}>{error}</p>:null}
    {result?<div style={{borderTop:'1px solid var(--border)',marginTop:18,paddingTop:16}}>
      <div style={{display:'flex',justifyContent:'space-between',gap:10,flexWrap:'wrap'}}><strong>Resultado da pesquisa</strong><small>{result.status==='succeeded'?'Síntese gerada':'Resultado parcial'} · {result.model||'sem modelo'}</small></div>
      <div style={{whiteSpace:'pre-wrap',lineHeight:1.65,marginTop:12}}>{result.answer}</div>
      {result.limitations.length?<div style={{marginTop:14}}><strong>Limitações</strong><ul>{result.limitations.map((item,i)=><li key={i}>{item}</li>)}</ul></div>:null}
      <div style={{marginTop:14}}><strong>Evidências recuperadas ({result.evidence.length})</strong>{result.evidence.length?<div style={{display:'grid',gap:10,marginTop:8}}>{result.evidence.map(item=><article key={item.id} style={{borderTop:'1px solid var(--border)',paddingTop:10}}><small style={{color:'var(--muted)'}}>{item.id} · {item.type} · {item.verification}</small><p style={{margin:'4px 0'}}>{item.url?<a href={item.url} target="_blank" rel="noreferrer">{item.title}</a>:item.title}</p>{item.refs?.filter(ref=>ref.url).map((ref,index)=><small key={index} style={{display:'block'}}><a href={ref.url} target="_blank" rel="noreferrer">{ref.publisher||'Abrir fonte'}</a></small>)}</article>)}</div>:<p style={{color:'var(--muted)'}}>Nenhuma evidência correspondente foi encontrada.</p>}</div>
      <div style={{borderTop:'1px solid var(--border)',marginTop:16,paddingTop:14}}>
        <div style={{display:'flex',gap:12,alignItems:'center',flexWrap:'wrap'}}>
          <button type="button" className="secondary-button" onClick={generateHypotheses} disabled={hypothesisLoading||!provider?.configured}>{hypothesisLoading?'Formulando…':'Gerar hipóteses testáveis'}</button>
          <small style={{color:'var(--muted)'}}>{provider?.configured ? 'O Krypton registra até 5 propostas; nenhuma é tratada como fato ou testada automaticamente.' : 'No modo gratuito, a pesquisa apresenta evidências recuperadas. A geração de hipóteses por modelo fica desativada para evitar custos.'}</small>
        </div>
        {hypothesisError?<p role="alert" style={{color:'var(--muted)'}}>{hypothesisError}</p>:null}
        {hypotheses.length?<div style={{display:'grid',gap:12,marginTop:14}}>
          <strong>Hipóteses propostas · {hypothesisModel||'modelo não identificado'}</strong>
          {hypotheses.map((item,index)=><article key={item.id} style={{borderTop:'1px solid var(--border)',paddingTop:10}}>
            <small style={{color:'var(--muted)'}}>H{index+1} · Proposta · confiança inicial {(item.confidence_before??0).toLocaleString('pt-BR',{style:'percent',maximumFractionDigits:0})}</small>
            <p style={{fontWeight:600,margin:'5px 0'}}>{item.statement}</p>
            {item.rationale?<p style={{margin:'4px 0',color:'var(--muted)'}}>{item.rationale}</p>:null}
            <small>Previsão testável: {JSON.stringify(item.testable_prediction)}</small>
            {item.assumptions.length?<p style={{margin:'5px 0'}}><small>Pressupostos: {item.assumptions.join(' · ')}</small></p>:null}
          </article>)}
        </div>:null}
        {hypotheses.length ? <ExperimentGovernancePanel workspaceId={workspaceId} hypotheses={hypotheses}/> : null}
      </div>
      <small style={{display:'block',marginTop:12,color:'var(--muted)'}}>Registro: {result.researchId}</small>
    </div>:null}
  </section>;
}
