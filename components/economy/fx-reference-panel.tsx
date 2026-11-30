'use client';
import {useCallback,useEffect,useState} from "react";
import {ArrowLeftRight,RefreshCw} from "lucide-react";
type Rate={date:string;base:string;quote:string;rate:number};
type Payload={status:string;source:string;methodology:string;retrievedAt:string;results:Rate[];message?:string};
const currencies=["BRL","EUR","GBP","JPY","CHF","CAD","AUD","CNY","ARS","CLP","MXN"];
const format=(value:number)=>new Intl.NumberFormat("pt-BR",{minimumFractionDigits:4,maximumFractionDigits:6}).format(value);
export function FxReferencePanel(){
 const [base,setBase]=useState("USD");
 const [data,setData]=useState<Payload|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const refresh=useCallback(async(silent=false)=>{
  if(!silent)setLoading(true);setError("");
  try{
   const quotes=currencies.filter(code=>code!==base).join(",");
   const response=await fetch("/api/market-data/fx?base="+base+"&quotes="+quotes,{cache:"no-store"});
   const payload=await response.json() as Payload;
   if(!response.ok)throw new Error(payload.message||"Fonte indisponível");
   setData(payload);
  }catch(cause){setError(cause instanceof Error?cause.message:"Falha ao consultar câmbio")}
  finally{if(!silent)setLoading(false)}
 },[base]);
 useEffect(()=>{void refresh();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh(true)},60_000);return()=>window.clearInterval(timer)},[refresh]);
 return <section className="fx-reference-panel">
  <div className="fx-reference-heading"><div><span className="eyebrow">MERCADO GLOBAL · CÂMBIO</span><h2>Taxas de referência internacionais</h2><p>Conversões diárias institucionais, sem chave de API.</p></div><button type="button" onClick={()=>void refresh()} disabled={loading} aria-label="Atualizar taxas"><RefreshCw size={15}/></button></div>
  <label className="fx-base-select">Moeda-base <select value={base} onChange={event=>setBase(event.target.value)}>{currencies.map(code=><option key={code} value={code}>{code}</option>)}<option value="USD">USD</option></select></label>
  {loading?<p className="fx-state">Consultando taxas de referência…</p>:null}
  {error?<p className="fx-error" role="status">{error}</p>:null}
  {data?.results?.length?<div className="fx-rate-grid">{data.results.map(row=><article className="fx-rate-card" key={row.quote}><div><strong>{row.quote}</strong><small>1 {row.base} equivale a</small></div><b>{format(row.rate)}</b><small>Data-base {new Date(row.date+"T12:00:00Z").toLocaleDateString("pt-BR")}</small></article>)}</div>:null}
  <div className="fx-reference-foot"><span>{data?.source??"Fonte: Frankfurter"}{data?.retrievedAt?" · Consulta "+new Date(data.retrievedAt).toLocaleTimeString("pt-BR"):""}</span><span>Atualização automática a cada minuto · referência diária, não é cotação negociável</span></div>
  <p className="fx-methodology"><ArrowLeftRight size={13}/>{data?.methodology??"Taxas de referência não substituem preços de compra e venda."}</p>
 </section>;
}
