'use client';

import { useState } from 'react';

type Hypothesis = { id: string; statement: string; status: string };
type Experiment = { id: string; name: string; status: string };
type Evaluation = { id: string; metric_name: string; sample_size: number; passed: boolean | null; findings: Record<string, unknown> };
type ImprovementProposal = { id: string; title: string; rationale: string; change_scope: string; expected_benefit: string; risk_assessment: string; status: string };

export function ExperimentGovernancePanel({ workspaceId, hypotheses }: { workspaceId: string; hypotheses: Hypothesis[] }) {
  const [selected, setSelected] = useState(hypotheses[0]?.id || '');
  const [name, setName] = useState('Benchmark controlado da hipótese');
  const [metric, setMetric] = useState('research_citation_compliance_v1');
  const [baseline, setBaseline] = useState('baseline-v1');
  const [candidate, setCandidate] = useState('candidate-v1');
  const [datasetName, setDatasetName] = useState('');
  const [datasetVersion, setDatasetVersion] = useState('');
  const [datasetReference, setDatasetReference] = useState('');
  const [experiment, setExperiment] = useState<Experiment | null>(null);
  const [observations, setObservations] = useState('[]');
  const [scoreRunId, setScoreRunId] = useState<string | null>(null);
  const [benchmarkCases, setBenchmarkCases] = useState('[\n  {\n    "caseId": "case-001",\n    "allowedEvidenceIds": ["M1", "N1"],\n    "baselineOutput": "Fatos nas fontes [M1]. Inferências. Hipóteses. Lacunas e limitações.",\n    "candidateOutput": "Fatos nas fontes [M1] [N1]. Inferências. Hipóteses. Lacunas e limitações."\n  }\n]');
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [improvementProposal, setImprovementProposal] = useState<ImprovementProposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function createProtocol() {
    setBusy(true); setError(''); setMessage(''); setEvaluation(null);
    try {
      const response = await fetch('/api/intelligence/experiments', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId, hypothesisId: selected, name, experimentType: 'benchmark',
          metricName: metric, baselineVersion: baseline, candidateVersion: candidate,
          datasetManifest: [{ name: datasetName, version: datasetVersion, reference: datasetReference }],
          humanApproved: true,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Não foi possível aprovar o protocolo.');
      setExperiment(data.experiment);
      setMessage('Protocolo aprovado e registrado. A execução do benchmark deve ocorrer fora do servidor do Krypton.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha inesperada.'); }
    finally { setBusy(false); }
  }

  async function scoreResponses() {
    if (!experiment) return;
    setBusy(true); setError(''); setMessage(''); setScoreRunId(null);
    try {
      const parsed = JSON.parse(benchmarkCases);
      const response = await fetch('/api/intelligence/experiments/' + experiment.id + '/score', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, taskId: 'research_citation_compliance_v1', cases: parsed }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Não foi possível pontuar as respostas.');
      setObservations(JSON.stringify(data.observations, null, 2));
      setScoreRunId(String(data.scoreRunId));
      setMessage('Pontuação registrada no histórico de auditoria (execução ' + data.scoreRunId + ') para ' + data.sampleSize + ' casos. As notas serão verificadas antes da avaliação.');
    } catch (e) { setError(e instanceof Error ? e.message : 'JSON de casos inválido.'); }
    finally { setBusy(false); }
  }

  async function reviewProposal(decision: 'approve' | 'reject') {
    if (!improvementProposal) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/intelligence/proposals/' + improvementProposal.id + '/review', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, decision }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Não foi possível revisar a proposta.');
      setImprovementProposal(data.proposal);
      setMessage(data.message);
    } catch (e) { setError(e instanceof Error ? e.message : 'Falha inesperada ao revisar proposta.'); }
    finally { setBusy(false); }
  }

  async function submitResults() {
    if (!experiment) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const parsed = JSON.parse(observations);
      const response = await fetch('/api/intelligence/experiments/' + experiment.id + '/results', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, evaluatorVersion: 'paired-evaluator-v1', observations: parsed, scoreRunId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Não foi possível avaliar os resultados.');
      setEvaluation(data.evaluation);
      setImprovementProposal(data.improvementProposal || null);
      setMessage(data.proposalWarning || (data.improvementProposal ? 'Resultados registrados. Uma proposta de melhoria foi criada e aguarda sua revisão.' : 'Resultados registrados. Nenhuma lacuna estrutural foi identificada nesta tarefa.'));
    } catch (e) { setError(e instanceof Error ? e.message : 'JSON de observações inválido.'); }
    finally { setBusy(false); }
  }

  return <section style={{ borderTop: '1px solid var(--border)', marginTop: 16, paddingTop: 16 }}>
    <span className="eyebrow">EXPERIMENTOS · GOVERNANÇA HUMANA</span>
    <h3 style={{ margin: '6px 0' }}>Aprovar hipótese e planejar benchmark</h3>
    <p style={{ color: 'var(--muted)', marginTop: 0 }}>A aprovação cria um protocolo pré-registrado. Não executa código nem valida dados automaticamente.</p>
    <div style={{ display: 'grid', gap: 10 }}>
      <label>Hipótese</label>
      <select value={selected} onChange={e => setSelected(e.target.value)}>
        {hypotheses.filter(item => item.status === 'proposed').map(item => <option key={item.id} value={item.id}>{item.statement}</option>)}
      </select>
      <label>Nome do experimento</label><input value={name} onChange={e => setName(e.target.value)} maxLength={180}/>
      <label>Métrica automática da tarefa (pontuação maior é melhor)</label><input value={metric} readOnly aria-readonly="true"/>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10 }}>
        <div><label>Versão baseline</label><input value={baseline} onChange={e => setBaseline(e.target.value)} maxLength={120}/></div>
        <div><label>Versão candidata</label><input value={candidate} onChange={e => setCandidate(e.target.value)} maxLength={120}/></div>
      </div>
      <label>Dataset — nome</label><input value={datasetName} onChange={e => setDatasetName(e.target.value)} placeholder="Conjunto de avaliação"/>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 10 }}>
        <div><label>Versão do dataset</label><input value={datasetVersion} onChange={e => setDatasetVersion(e.target.value)} placeholder="v1"/></div>
        <div><label>Referência / hash / URI</label><input value={datasetReference} onChange={e => setDatasetReference(e.target.value)} placeholder="Identificador reproduzível"/></div>
      </div>
      <button className="primary-button" type="button" disabled={busy || !selected || !name.trim() || !metric.trim() || !baseline.trim() || !candidate.trim() || !datasetName.trim() || !datasetVersion.trim() || !datasetReference.trim()} onClick={createProtocol}>{busy ? 'Registrando…' : 'Aprovar e criar protocolo'}</button>
    </div>
    {experiment ? <div style={{ borderTop: '1px solid var(--border)', marginTop: 14, paddingTop: 14 }}>
      <strong>Protocolo registrado · {experiment.name}</strong>
      <p><small>ID: {experiment.id} · Estado: {experiment.status} · mínimo estatístico: 30 casos</small></p>
      <label>Respostas baseline/candidato para pontuação automática — research_citation_compliance_v1</label>
      <textarea rows={9} value={benchmarkCases} onChange={e => setBenchmarkCases(e.target.value)} style={{ width: '100%', fontFamily: 'monospace' }} />
      <small>Formato por caso: caseId, allowedEvidenceIds, baselineOutput e candidateOutput. A tarefa verifica apenas estrutura e identificadores de citações.</small>
      <button className="secondary-button" type="button" disabled={busy} onClick={scoreResponses}>{busy ? 'Pontuando…' : 'Pontuar respostas com tarefa tipada'}</button>
      <label>Resultados pareados em JSON — mínimo de 30 casos distintos, mesmos casos no baseline e candidato; notas entre 0 e 1</label>
      {scoreRunId ? <small>Artefato de pontuação vinculado: {scoreRunId}. Alterar as notas manualmente invalida a conferência.</small> : null}
      <textarea rows={9} value={observations} onChange={e => setObservations(e.target.value)} style={{ width: '100%', fontFamily: 'monospace' }}/>
      <button className="secondary-button" type="button" disabled={busy || (metric === 'research_citation_compliance_v1' && !scoreRunId)} onClick={submitResults}>{busy ? 'Avaliando…' : 'Registrar resultados e avaliar'}</button>
    </div> : null}
    {error ? <p role="alert" style={{ color: 'var(--danger,#d66)' }}>{error}</p> : null}
    {message ? <p role="status">{message}</p> : null}
    {evaluation ? <article style={{ border: '1px solid var(--border)', padding: 12, marginTop: 10 }}>
      <strong>Resultado: {String(evaluation.findings.decision || 'indefinido')}</strong>
      <p>Amostra: {evaluation.sample_size} · Métrica: {evaluation.metric_name}</p>
      <p>Baseline: {String(evaluation.findings.mean_baseline)} · Candidato: {String(evaluation.findings.mean_candidate)}</p>
      <p>IC 95% da diferença: {JSON.stringify(evaluation.findings.confidence_interval_95)}</p>
      <small>Uma avaliação positiva não promove automaticamente modelos ou alterações para produção.</small>
    </article> : null}
    {improvementProposal ? <article style={{ border: '1px solid var(--border)', padding: 12, marginTop: 10 }}>
      <span className="eyebrow">PROPOSTA DE MELHORIA · REVISÃO HUMANA</span>
      <strong>{improvementProposal.title}</strong>
      <p>{improvementProposal.rationale}</p>
      <p><small>Escopo: {improvementProposal.change_scope} · Estado: {improvementProposal.status}</small></p>
      <p>{improvementProposal.expected_benefit}</p>
      <small>Risco: {improvementProposal.risk_assessment}</small>
      <p><small>ID: {improvementProposal.id}. A revisão registra uma decisão; não aplica alterações automaticamente.</small></p>
      {improvementProposal.status === 'pending_review' ? <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="primary-button" type="button" disabled={busy} onClick={() => reviewProposal('approve')}>Aprovar proposta</button>
        <button className="secondary-button" type="button" disabled={busy} onClick={() => reviewProposal('reject')}>Rejeitar proposta</button>
      </div> : null}
    </article> : null}
  </section>;
}
