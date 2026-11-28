'use client';

import { useMemo, useState } from 'react';
import { AlertTriangle, Calculator, Info } from 'lucide-react';
import { calculateInvestmentScore, type InvestmentMetrics } from '@/lib/analytics/investment-score';

const fields: Array<{ key: keyof InvestmentMetrics; label: string; suffix: string; hint: string; step: string }> = [
  { key: 'annualReturnPct', label: 'Retorno anual histórico', suffix: '%', hint: 'Informe o retorno anualizado e o período de referência.', step: '0.01' },
  { key: 'volatilityPct', label: 'Volatilidade anualizada', suffix: '%', hint: 'Use a mesma janela temporal do retorno.', step: '0.01' },
  { key: 'maxDrawdownPct', label: 'Drawdown máximo', suffix: '%', hint: 'Informe como valor negativo. Ex.: -18.', step: '0.01' },
  { key: 'expenseRatioPct', label: 'Taxa de administração / custo anual', suffix: '%', hint: 'Use o custo anual total comparável, quando disponível.', step: '0.01' },
  { key: 'liquidityDays', label: 'Prazo de liquidação', suffix: 'dias', hint: 'Prazo informado em regulamento ou documento oficial.', step: '1' },
  { key: 'benchmarkExcessPct', label: 'Excesso sobre benchmark', suffix: 'p.p.', hint: 'Retorno do ativo menos retorno do benchmark no mesmo período.', step: '0.01' },
];

export function InvestmentAnalysisLab() {
  const [values, setValues] = useState<Record<keyof InvestmentMetrics, string>>({
    annualReturnPct: '', volatilityPct: '', maxDrawdownPct: '', expenseRatioPct: '', liquidityDays: '', benchmarkExcessPct: '',
  });
  const parsed = useMemo(() => Object.fromEntries(fields.map(({ key }) => [key, values[key].trim() === '' ? null : Number(values[key])])) as InvestmentMetrics, [values]);
  const result = useMemo(() => {
    try { return calculateInvestmentScore(parsed); } catch { return null; }
  }, [parsed]);

  return <div className="analysis-lab">
    <section className="analysis-input-panel">
      <div className="analysis-panel-heading"><div><span className="eyebrow">FERRAMENTA QUANTITATIVA</span><h2>Dados do investimento</h2><p>Insira métricas de fontes confiáveis e com períodos equivalentes.</p></div><Calculator size={20}/></div>
      <div className="analysis-fields">
        {fields.map((field) => <label className="analysis-field" key={field.key}><span>{field.label}</span><div className="analysis-input-wrap"><input type="number" inputMode="decimal" step={field.step} value={values[field.key]} onChange={(event) => setValues((current) => ({ ...current, [field.key]: event.target.value }))} placeholder="Não informado"/><small>{field.suffix}</small></div><small className="analysis-hint">{field.hint}</small></label>)}
      </div>
      <div className="analysis-note"><Info size={15}/><span>Campos em branco não são estimados. A pontuação exige pelo menos três dimensões preenchidas.</span></div>
    </section>
    <section className="analysis-result-panel" aria-live="polite">
      <div className="analysis-panel-heading"><div><span className="eyebrow">RESULTADO EXPLICÁVEL</span><h2>Perfil quantitativo</h2><p>Modelo de pesos explícitos, sem caixa-preta.</p></div></div>
      <div className="analysis-score-row"><div className="analysis-score">{result?.score ?? '—'}<small>/100</small></div><div><strong>{result?.classification === 'insufficient' ? 'Dados insuficientes' : result?.classification === 'fragile' ? 'Pontuação baixa' : result?.classification === 'moderate' ? 'Pontuação intermediária' : 'Pontuação elevada'}</strong><span>{result?.coveragePct ?? 0}% dos pesos cobertos</span></div></div>
      <div className="analysis-dimensions">{result?.dimensions.map((dimension) => <div className="analysis-dimension" key={dimension.key}><div><span>{dimension.label}</span><strong>{dimension.score === null ? 'N/D' : `${dimension.score.toFixed(1)} / 100`}</strong></div><div className="analysis-bar"><span style={{ width: `${dimension.score ?? 0}%` }}/></div><small>Peso: {dimension.weight}% · {dimension.explanation}</small></div>)}</div>
      <div className="analysis-disclaimer"><AlertTriangle size={16}/><p>{result?.disclaimer}</p></div>
    </section>
  </div>;
}
