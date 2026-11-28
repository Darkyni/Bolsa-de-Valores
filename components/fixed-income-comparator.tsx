'use client';

import { useMemo, useState } from 'react';
import { AlertCircle, Calculator, Info } from 'lucide-react';
import { compareCdbScenarios } from '@/lib/finance/fixed-income';

const money = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
const pct = (value: number) => `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

export function FixedIncomeComparator() {
  const [principal, setPrincipal] = useState('10000');
  const [days, setDays] = useState('365');
  const [cdi, setCdi] = useState('');
  const [multiplier, setMultiplier] = useState('100');
  const [fixed, setFixed] = useState('');
  const parsed = [principal, days, cdi, multiplier, fixed].map(Number);
  const valid = [principal, days, cdi, multiplier, fixed].every((value) => value.trim() !== '') && parsed.every(Number.isFinite) && parsed[0] > 0 && parsed[1] >= 1 && parsed[1] <= 3650 && parsed[2] >= 0 && parsed[3] >= 1 && parsed[4] >= 0;
  const result = useMemo(() => {
    if (!valid) return null;
    try { return compareCdbScenarios({ principal: parsed[0], days: parsed[1], cdiAnnualPct: parsed[2], cdiMultiplierPct: parsed[3], fixedAnnualPct: parsed[4] }); }
    catch { return null; }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [principal, days, cdi, multiplier, fixed, valid]);

  return <div className="finance-tool-grid">
    <section className="finance-tool-panel">
      <div className="tool-title"><Calculator size={19}/><div><span className="eyebrow">SIMULADOR EDUCACIONAL</span><h2>Parâmetros da comparação</h2></div></div>
      <div className="finance-fields">
        <label>Valor inicial (R$)<input type="number" min="1" step="100" value={principal} onChange={(e) => setPrincipal(e.target.value)}/></label>
        <label>Prazo (dias corridos)<input type="number" min="1" max="3650" step="1" value={days} onChange={(e) => setDays(e.target.value)}/></label>
        <label>CDI anual (% a.a.)<input type="number" min="0" max="100" step="0.01" placeholder="Informe a taxa" value={cdi} onChange={(e) => setCdi(e.target.value)}/></label>
        <label>Percentual do CDI (%)<input type="number" min="1" max="300" step="0.1" value={multiplier} onChange={(e) => setMultiplier(e.target.value)}/></label>
        <label>CDB prefixado (% a.a.)<input type="number" min="0" max="100" step="0.01" placeholder="Informe a taxa" value={fixed} onChange={(e) => setFixed(e.target.value)}/></label>
      </div>
      <div className="finance-inline-note"><Info size={15}/> Informe taxas de mesma data-base e confirme as condições do emissor antes de comparar.</div>
    </section>
    <section className="finance-tool-panel results-panel" aria-live="polite">
      <span className="eyebrow">RESULTADO ESTIMADO</span><h2>Comparação líquida</h2>
      {!result ? <div className="tool-empty"><AlertCircle size={20}/><strong>Preencha as taxas para calcular</strong><span>O CDI e a taxa prefixada não são preenchidos automaticamente para evitar apresentar dados desatualizados como atuais.</span></div> : <>
        <div className="scenario-results">{[result.cdi, result.fixed].map((item) => <article className="scenario-card" key={item.label}><span>{item.label}</span><strong>{money(item.netAmount)}</strong><small>Ganho líquido: {money(item.netGain)}</small><div className="scenario-detail"><span>Rentabilidade líquida</span><b>{pct(item.netReturnPct)}</b></div><div className="scenario-detail"><span>IR estimado</span><b>{money(item.incomeTax)}</b></div><div className="scenario-detail"><span>IOF estimado</span><b>{money(item.iof)}</b></div></article>)}</div>
        <div className="comparison-delta">Diferença entre os cenários: <strong>{money(Math.abs(result.cdi.netAmount - result.fixed.netAmount))}</strong> em favor de {result.cdi.netAmount >= result.fixed.netAmount ? result.cdi.label : result.fixed.label}.</div>
        <div className="assumptions"><strong>Premissas e limitações</strong><ul>{result.assumptions.map((item) => <li key={item}>{item}</li>)}</ul></div>
      </>}
    </section>
  </div>;
}
