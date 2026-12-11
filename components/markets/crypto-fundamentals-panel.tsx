'use client';

import { useEffect, useState } from 'react';

type Payload = {
  status:string; symbol:string; name:string; priceUsd:number|null; marketCapUsd:number|null;
  volume24hUsd:number|null; fullyDilutedValuationUsd:number|null; circulatingSupplyPct:number|null;
  volatility30dPct:number|null; maxDrawdown365dPct:number|null; asOf:string; source:string; sourceUrl:string;
  fundamentalScore:{score:number|null;label:string;coveragePct:number;availableFactors:string[];missingFactors:string[];reason:string};
  limitations:string[];
  message?:string;
};
const usd=(value:number|null)=>value===null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'USD',maximumFractionDigits:2}).format(value);
const pct=(value:number|null)=>value===null?'—':value.toLocaleString('pt-BR',{maximumFractionDigits:2})+'%';

export function CryptoFundamentalsPanel({symbol}:{symbol:string}) {
  const [data,setData]=useState<Payload|null>(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(false);
  useEffect(()=>{
    let active=true;setLoading(true);setError('');setData(null);
    fetch('/api/crypto/fundamentals?symbol='+encodeURIComponent(symbol),{cache:'no-store'})
      .then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.message||'Fundamentos indisponíveis');if(active)setData(payload as Payload);})
      .catch(cause=>{if(active)setError(cause instanceof Error?cause.message:'Falha ao consultar dados do protocolo.');})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[symbol]);
  return <section className="finance-tool-panel market-live-panel">
    <div className="market-history-heading"><div><span className="eyebrow">TOKENOMICS · LIQUIDEZ · RISCO</span><h3>Fundamentos do criptoativo</h3></div></div>
    {loading&&<p className="market-quote-message">Consultando dados de mercado e histórico…</p>}
    {error&&<p className="market-quote-error" role="alert">{error}</p>}
    {data&&<>
      <div className="global-research-insights"><article><span>Krypton Crypto Fundamental Score</span><strong>{data.fundamentalScore.score===null?'—':data.fundamentalScore.score+'/100'}</strong><small>{data.fundamentalScore.label} · Cobertura {data.fundamentalScore.coveragePct}%</small><small>{data.fundamentalScore.reason}</small></article></div>
      <div className="global-research-data-grid">
        <div className="global-research-data"><span>Preço indicativo</span><strong>{usd(data.priceUsd)}</strong></div>
        <div className="global-research-data"><span>Capitalização</span><strong>{usd(data.marketCapUsd)}</strong></div>
        <div className="global-research-data"><span>Volume 24h</span><strong>{usd(data.volume24hUsd)}</strong></div>
        <div className="global-research-data"><span>FDV</span><strong>{usd(data.fullyDilutedValuationUsd)}</strong></div>
        <div className="global-research-data"><span>Oferta circulante</span><strong>{pct(data.circulatingSupplyPct)}</strong></div>
        <div className="global-research-data"><span>Volatilidade 30d anualizada</span><strong>{pct(data.volatility30dPct)}</strong></div>
        <div className="global-research-data"><span>Drawdown máximo 365d</span><strong>{pct(data.maxDrawdown365dPct)}</strong></div>
      </div>
      <p className="market-quote-meta">Fatores disponíveis: {data.fundamentalScore.availableFactors.join(', ')||'nenhum'}. Ausentes: {data.fundamentalScore.missingFactors.join(', ')||'nenhum'}.</p>
      <ul className="market-quote-meta">{data.limitations.map(item=><li key={item}>{item}</li>)}</ul>
      <p className="market-quote-meta">Fonte: <a href={data.sourceUrl} target="_blank" rel="noreferrer">{data.source}</a> · Atualizado em {new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium',timeStyle:'short'}).format(new Date(data.asOf))}.</p>
    </>}
  </section>;
}
