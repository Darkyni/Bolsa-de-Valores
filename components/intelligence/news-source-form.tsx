'use client';
import { useState } from 'react';
import type { FormEvent } from 'react';
const presets = [
  { name: 'Agência Brasil · Últimas notícias', url: 'https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml', category: 'brazil' },
  { name: 'Agência Brasil · Economia', url: 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml', category: 'economy' },
  { name: 'Agência Brasil · Economia', url: 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml', category: 'economy' },
  { name: 'BBC World News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'world' },
  { name: 'Deutsche Welle', url: 'https://rss.dw.com/rdf/rss-en-all', category: 'world' },
  { name: 'The Guardian World', url: 'https://www.theguardian.com/world/rss', category: 'world' },
  { name: 'NPR News', url: 'https://feeds.npr.org/1001/rss.xml', category: 'world' },
];
export function NewsSourceForm({ workspaceId }: { workspaceId: string }) {
  const [selected,setSelected]=useState('0');
  const [name,setName]=useState(presets[0].name);
  const [feedUrl,setFeedUrl]=useState(presets[0].url);
  const [category,setCategory]=useState(presets[0].category);
  const [pollIntervalMinutes,setPollIntervalMinutes]=useState(60);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  function selectPreset(value:string){
    setSelected(value);
    const preset=presets[Number(value)];
    if(preset){setName(preset.name);setFeedUrl(preset.url);setCategory(preset.category);setPollIntervalMinutes(60);}
    else{setName('');setFeedUrl('');setCategory('general');setPollIntervalMinutes(60);}
  }
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setBusy(true);setMessage('');
    try{
      const response=await fetch('/api/intelligence/news/sources',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({workspaceId,name,feedUrl,category,pollIntervalMinutes})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.message||'Não foi possível cadastrar a fonte.');
      setMessage('Fonte cadastrada. A próxima coleta automática ocorrerá pelo agendador.');
    }catch(error){setMessage(error instanceof Error?error.message:'Falha ao cadastrar fonte.');}
    finally{setBusy(false);}
  }
  return <form onSubmit={submit} style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(220px,1fr))',gap:10,alignItems:'end'}}>
    <label style={{display:'grid',gap:6}}>
      <span className="eyebrow">MODELO DE FONTE</span>
      <select value={selected} onChange={e=>selectPreset(e.target.value)} style={{minHeight:42,padding:'8px 10px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface)',color:'var(--foreground)'}}>
        {presets.map((item,index)=><option key={item.url} value={index}>{item.name}</option>)}
        <option value="custom">Feed personalizado (domínio permitido)</option>
      </select>
    </label>
    <label style={{display:'grid',gap:6}}>
      <span className="eyebrow">NOME DA FONTE</span>
      <input value={name} onChange={e=>{setSelected('custom');setName(e.target.value);}} required minLength={2} maxLength={160} placeholder="Nome do veículo ou instituição" style={{minHeight:42,padding:'8px 10px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface)',color:'var(--foreground)'}}/>
    </label>
    <label style={{display:'grid',gap:6,gridColumn:'1/-1'}}>
      <span className="eyebrow">URL RSS/ATOM HTTPS</span>
      <input type="url" value={feedUrl} onChange={e=>{setSelected('custom');setFeedUrl(e.target.value);}} required maxLength={2048} placeholder="https://dominio-permitido.com/feed.xml" style={{minHeight:42,padding:'8px 10px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface)',color:'var(--foreground)'}}/>
    </label>
    <label style={{display:'grid',gap:6}}>
      <span className="eyebrow">CATEGORIA</span>
      <select value={category} onChange={e=>setCategory(e.target.value)} style={{minHeight:42,padding:'8px 10px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface)',color:'var(--foreground)'}}>
        {['general','brazil','world','economy','politics','technology','science','cybersecurity','energy','health','geopolitics'].map(value=><option key={value} value={value}>{value}</option>)}
      </select>
    </label>
    <label style={{display:'grid',gap:6}}><span className="eyebrow">FREQUÊNCIA</span><select value={pollIntervalMinutes} onChange={e=>setPollIntervalMinutes(Number(e.target.value))} style={{minHeight:42,padding:'8px 10px',borderRadius:8,border:'1px solid var(--border)',background:'var(--surface)',color:'var(--foreground)'}}>{[[5,'5 minutos'],[15,'15 minutos'],[30,'30 minutos'],[60,'1 hora'],[180,'3 horas'],[360,'6 horas'],[720,'12 horas'],[1440,'24 horas']].map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
    <small style={{gridColumn:'1/-1',color:'var(--muted)'}}>O intervalo é uma meta mínima: o agendador processa um feed por execução, então a fila e a disponibilidade do GitHub podem aumentar o tempo real entre coletas.</small>
    <button type="submit" disabled={busy||name.trim().length<2||!feedUrl.trim()} className="primary-button" style={{minHeight:42}}>{busy?'Cadastrando…':'Adicionar fonte'}</button>
    {message?<p role="status" style={{gridColumn:'1/-1',margin:0,color:'var(--muted)'}}>{message}</p>:null}
  </form>;
}
