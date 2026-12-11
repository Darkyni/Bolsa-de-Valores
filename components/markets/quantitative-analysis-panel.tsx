'use client';

import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, RefreshCw, ShieldAlert, TrendingDown, TrendingUp } from 'lucide-react';

type Analysis = {
  symbol: string; source: string; sourceUrl: string; methodology: string; asOf: string; historyStart:string|null; historyEnd:string|null; sampleYears:number; observations: number; priceBasis:'adjusted_close'|'close'; analysisCurrency?:string;
  indicators: { sma: Record<string, number|null>; ema12: number|null; ema26: number|null; rsi14: number|null; macd: number|null; macdSignal: number|null; macdHistogram: number|null; bollinger: { middle:number|null; upper:number|null; lower:number|null; position:number|null } };
  risk: { annualizedVolatility:number|null; maxDrawdown:number|null; sharpe:number|null; sortino:number|null; historicalVaR95:number|null; historicalCVaR95:number|null };
  trend: { direction:string; slope:number|null; rSquared:number|null };
  scenarios: Array<{ horizon:string; days:number; p5:number; p25:number; median:number; p75:number; p95:number; probabilityOfLoss:number }>;
  technicalScore:number|null; technicalScoreCoverage:number; technicalScoreLabel:string; technicalScoreReason:string; dataScore:number|null; dataScoreReason:string; warnings:string[];
};
type Props = { symbol:string; assetClass?:'global'|'equity'|'fii'|'crypto'; currency?:string };
const money=(value:number|null|undefined,currency:string)=>value==null||!Number.isFinite(value)?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency,maximumFractionDigits:2}).format(value);
const number=(value:number|null|undefined,suffix='')=>value==null||!Number.isFinite(value)?'—':value.toLocaleString('pt-BR',{maximumFractionDigits:2})+suffix;
const asDate=(value:string)=>new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium'}).format(new Date(value));

export function QuantitativeAnalysisPanel({symbol,assetClass='global',currency='USD'}:Props) {
  const [analysis,setAnalysis]=useState<Analysis|null>(null);
  const [message,setMessage]=useState('');
  const [loading,setLoading]=useState(false);
  const [refresh,setRefresh]=useState(0);
  useEffect(()=>{
    let active=true;setLoading(true);setMessage('');setAnalysis(null);
    fetch('/api/quantitative-analysis?symbol='+encodeURIComponent(symbol)+'&class='+assetClass+'&currency='+encodeURIComponent(currency),{cache:'no-store'})
      .then(async response=>{const payload=await response.json();if(!response.ok)throw new Error(payload.message||'Análise indisponível');if(payload.status!=='ok'||!payload.analysis)throw new Error(payload.message||'Dados insuficientes para calcular a análise.');if(active)setAnalysis(payload.analysis as Analysis);})
      .catch(error=>{if(active)setMessage(error instanceof Error?error.message:'Não foi possível calcular a análise.');})
      .finally(()=>{if(active)setLoading(false);});
    return()=>{active=false;};
  },[symbol,assetClass,currency,refresh]);
  const card=(label:string,value:string,detail?:string)=><article className="quant-analysis-metric" key={label}><span>{label}</span><strong>{value}</strong>{detail&&<small>{detail}</small>}</article>;
  const a=analysis;
  const displayCurrency=a?.analysisCurrency??currency;
  return <section className="quant-analysis">
    <header className="quant-analysis-heading"><div><span className="global-equities-kicker">KRYPTON QUANT · {symbol}</span><h3>Análise quantitativa</h3><p>Indicadores calculados sobre a série histórica disponível, com fonte e limitações identificadas.</p></div><button type="button" onClick={()=>setRefresh(value=>value+1)} disabled={loading}><RefreshCw size={14}/> Atualizar</button></header>
    {loading&&<p className="global-equities-state">Calculando indicadores e cenários estatísticos…</p>}
    {message&&!loading&&<div className="quant-analysis-empty"><AlertTriangle size={18}/><div><strong>Análise indisponível</strong><p>{message}</p><span>Nenhum valor foi estimado sem histórico válido.</span></div></div>}
    {a&&<>
      <div className="quant-analysis-score"><div><span>Krypton Technical Score</span><strong>{a.technicalScore===null?'—':a.technicalScore+'/100'}</strong><small>{a.technicalScoreLabel} · Cobertura dos fatores: {a.technicalScoreCoverage}% · {a.technicalScoreReason}</small><small>{a.dataScoreReason}</small></div><span className="quant-analysis-asof">{a.observations} {assetClass==='crypto'?'observações':'pregões'} · {a.historyStart?asDate(a.historyStart):'—'} a {a.historyEnd?asDate(a.historyEnd):asDate(a.asOf)} · {number(a.sampleYears,' anos')} · {a.priceBasis==='adjusted_close'?'fechamento ajustado':'fechamento bruto'}</span></div>
      <div className="quant-analysis-section"><div className="quant-analysis-section-title"><Activity size={16}/><h4>Indicadores técnicos</h4></div><div className="quant-analysis-grid">
        {card('SMA 20',money(a.indicators.sma['20'],displayCurrency))}{card('SMA 50',money(a.indicators.sma['50'],displayCurrency))}{card('SMA 100',money(a.indicators.sma['100'],displayCurrency))}{card('SMA 200',money(a.indicators.sma['200'],displayCurrency))}{card('EMA 12',money(a.indicators.ema12,displayCurrency))}{card('EMA 26',money(a.indicators.ema26,displayCurrency))}{card('RSI · 14',number(a.indicators.rsi14),a.indicators.rsi14===null?'Histórico insuficiente':a.indicators.rsi14>=70?'Faixa tradicional de sobrecompra':a.indicators.rsi14<=30?'Faixa tradicional de sobrevenda':'Faixa intermediária')}{card('MACD',number(a.indicators.macd),a.indicators.macdHistogram===null?'Sinal indisponível':a.indicators.macdHistogram>=0?'Histograma positivo':'Histograma negativo')}
      </div></div>
      <div className="quant-analysis-section"><div className="quant-analysis-section-title"><ShieldAlert size={16}/><h4>Risco histórico</h4></div><div className="quant-analysis-grid">
        {card('Volatilidade anualizada',number(a.risk.annualizedVolatility,'%'))}{card('Máximo drawdown',number(a.risk.maxDrawdown,'%'))}{card('Sharpe · taxa livre de risco zero',number(a.risk.sharpe))}{card('Sortino · downside histórico',number(a.risk.sortino))}{card('VaR histórico · 95%',number(a.risk.historicalVaR95,'%'))}{card('CVaR histórico · 95%',number(a.risk.historicalCVaR95,'%'))}
      </div></div>
      <div className="quant-analysis-section"><div className="quant-analysis-section-title"><TrendingUp size={16}/><h4>Tendência e cenários condicionais</h4></div><div className="quant-analysis-trend"><strong>{a.trend.direction==='positive'?'Tendência positiva':a.trend.direction==='negative'?'Tendência negativa':a.trend.direction==='sideways'?'Tendência lateral':'Dados insuficientes'}</strong><span>R²: {number(a.trend.rSquared)}</span></div>
        {a.scenarios.length?<div className="quant-analysis-table-wrap"><table><thead><tr><th>Horizonte</th><th>Pessimista · P5</th><th>Mediana</th><th>Otimista · P95</th><th>Prob. abaixo do preço inicial</th></tr></thead><tbody>{a.scenarios.map(row=><tr key={row.days}><td>{row.horizon}</td><td>{money(row.p5,displayCurrency)}</td><td>{money(row.median,displayCurrency)}</td><td>{money(row.p95,displayCurrency)}</td><td>{number(row.probabilityOfLoss,'%')}</td></tr>)}</tbody></table></div>:<p className="global-equities-state">Monte Carlo indisponível: são necessários pelo menos 30 retornos válidos.</p>}
        <p className="global-equities-data-note">Bootstrap histórico com 5.000 trajetórias, reamostrando retornos logarítmicos observados. Preserva parte da assimetria e dos eventos extremos da amostra, mas ainda supõe retornos independentes e distribuição de regimes semelhante à histórica. Resultados são cenários condicionais, não metas de preço; não antecipam eventos futuros, custos, impostos, dividendos futuros ou inflação.</p>
      </div>
      <div className="quant-analysis-section"><div className="quant-analysis-section-title"><TrendingDown size={16}/><h4>Bandas de Bollinger · 20 períodos</h4></div><div className="quant-analysis-grid">{card('Banda superior',money(a.indicators.bollinger.upper,displayCurrency))}{card('Média central',money(a.indicators.bollinger.middle,displayCurrency))}{card('Banda inferior',money(a.indicators.bollinger.lower,displayCurrency))}{card('Posição relativa',number(a.indicators.bollinger.position===null?null:a.indicators.bollinger.position*100,'%'))}</div></div>
      {a.warnings.length>0&&<div className="quant-analysis-warnings">{a.warnings.map(warning=><p key={warning}><AlertTriangle size={13}/>{warning}</p>)}</div>}
      <footer className="global-equities-data-note">Fonte: <a href={a.sourceUrl} target="_blank" rel="noreferrer">{a.source}</a>. {a.methodology} Última observação: {asDate(a.asOf)}. Retornos calculados a partir de {a.priceBasis==='adjusted_close'?'fechamentos ajustados':'fechamentos brutos'}; Sharpe assume taxa livre de risco zero e não deve ser comparado diretamente entre mercados sem ajuste. Projeções estatísticas representam cenários condicionais baseados em dados e premissas. Não são garantias de rentabilidade nem recomendações individualizadas de investimento.</footer>
    </>}
  </section>;
}
