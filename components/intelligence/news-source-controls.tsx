'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
const intervals = [5,15,30,60,180,360,720,1440];
export function NewsSourceControls({sourceId,enabled,pollIntervalMinutes}:{sourceId:string;enabled:boolean;pollIntervalMinutes:number}) {
  const router=useRouter();
  const [active,setActive]=useState(enabled);
  const [interval,setInterval]=useState(pollIntervalMinutes);
  const [busy,setBusy]=useState(false);
  const [collecting,setCollecting]=useState(false);
  const [message,setMessage]=useState('');
  async function save(patch:Record<string,unknown>){
    setBusy(true);setMessage('');
    try{
      const response=await fetch('/api/intelligence/news/sources',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({sourceId,...patch})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.message||'Não foi possível atualizar a fonte.');
      if(typeof result.source.enabled==='boolean')setActive(result.source.enabled);
      if(typeof result.source.poll_interval_minutes==='number')setInterval(result.source.poll_interval_minutes);
      setMessage('Atualizado');router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:'Falha ao atualizar.');}
    finally{setBusy(false);}
  }
  async function collectNow(){
    setCollecting(true);setMessage('');
    try{
      const response=await fetch('/api/intelligence/news/ingest',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sourceId})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.message||'Não foi possível coletar esta fonte.');
      setMessage(`Coleta concluída: ${result.fetchedArticles||0} itens lidos, ${result.insertedArticles||0} novos.`);
      router.refresh();
    }catch(error){setMessage(error instanceof Error?error.message:'Falha ao coletar fonte.');}
    finally{setCollecting(false);}
  }
  return <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginTop:8}}>
    <select aria-label="Intervalo de coleta" value={interval} disabled={busy||!active} onChange={e=>{const value=Number(e.target.value);setInterval(value);void save({pollIntervalMinutes:value});}} style={{minHeight:34,padding:'4px 8px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface)',color:'var(--foreground)'}}>{intervals.map(value=><option key={value} value={value}>{value<60?`${value} min`:value===60?'1 hora':value===1440?'24 horas':`${value/60} horas`}</option>)}</select>
    <button type="button" disabled={busy} onClick={()=>void save({enabled:!active})} style={{minHeight:34,padding:'4px 10px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface)',color:'var(--foreground)'}}>{busy?'Salvando…':active?'Pausar fonte':'Reativar fonte'}</button>
    <button type="button" disabled={busy||collecting||!active} onClick={()=>void collectNow()} style={{minHeight:34,padding:'4px 10px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface)',color:'var(--foreground)'}}>{collecting?'Coletando…':'Coletar agora'}</button>
    {message?<small role="status" style={{color:'var(--muted)'}}>{message}</small>:null}
  </div>;
}
