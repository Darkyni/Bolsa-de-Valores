'use client';

import { FormEvent, useState } from 'react';
import { Search, Database, AlertCircle, ExternalLink, Building2, ChevronDown, BookOpen, Activity, SlidersHorizontal } from 'lucide-react';
import { FundHistory } from '@/components/funds/fund-history';

type Latest = { competence_date: string; net_asset_value: number | null; quota_value: number | null; subscriptions: number | null; redemptions: number | null; investor_count: number | null } | null;
type Fund = { cnpj_classe: string; cnpj_fundo: string | null; codigo_cvm: string | null; denomination: string; fund_type: string | null; class_type: string | null; classification: string | null; situation: string | null; administrator: string | null; manager: string | null; source_updated_at: string | null; latest: Latest };
type ApiResult = { status: string; source: string; license?: string; results: Fund[]; message?: string };

const brl = (value: number | null | undefined) => value == null ? '—' : new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 }).format(value);
const integer = (value: number | null | undefined) => value == null ? '—' : new Intl.NumberFormat('pt-BR').format(value);

export function FundSearch() {
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [classification, setClassification] = useState('');
  const [situation, setSituation] = useState('');
  const [data, setData] = useState<ApiResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expandedFund, setExpandedFund] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2) { setError('Digite pelo menos dois caracteres ou um CNPJ.'); return; }
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ q: query.trim() });
      if (type.trim()) params.set('type', type.trim());
      if (classification.trim()) params.set('classification', classification.trim());
      if (situation.trim()) params.set('situation', situation.trim());
      const response = await fetch(`/api/funds?${params.toString()}`, { cache: 'no-store' });
      const result = await response.json() as ApiResult;
      if (!response.ok) throw new Error(result.message || 'Não foi possível consultar os fundos.');
      setData(result);
      if (result.status === 'not_configured') setError('A integração com o banco de dados ainda não foi configurada.');
      else if (!result.results?.length) setError('Nenhum fundo encontrado com esses critérios. Confira os filtros ou tente uma busca mais ampla.');
    } catch (err) { setError(err instanceof Error ? err.message : 'Falha inesperada na consulta.'); setData(null); }
    finally { setLoading(false); }
  }

  return <div className="fund-search-layout">
    <section className="fund-search-panel">
      <div className="fund-search-heading"><div className="fund-search-icon"><Search size={18}/></div><div><span className="eyebrow">CONSULTA CADASTRAL</span><h2>Localizar fundo ou classe</h2></div></div>
      <form className="fund-search-form" onSubmit={submit}>
        <label htmlFor="fund-query">Nome do fundo ou CNPJ</label>
        <div className="fund-search-control"><input id="fund-query" value={query} onChange={e => setQuery(e.target.value)} placeholder="Ex.: fundo de ações ou 00.000.000/0000-00" maxLength={80}/><button type="submit" disabled={loading}>{loading ? 'Consultando…' : <><Search size={15}/> Consultar</>}</button></div>
        <div className="fund-filter-grid">
          <label htmlFor="fund-type">Tipo do fundo <input id="fund-type" value={type} onChange={e => setType(e.target.value)} placeholder="Ex.: FIF" maxLength={60}/></label>
          <label htmlFor="fund-classification">Classificação <input id="fund-classification" value={classification} onChange={e => setClassification(e.target.value)} placeholder="Ex.: Ações" maxLength={60}/></label>
          <label htmlFor="fund-situation">Situação cadastral <input id="fund-situation" value={situation} onChange={e => setSituation(e.target.value)} placeholder="Ex.: Em funcionamento" maxLength={60}/></label>
        </div>
        <small>Os filtros são opcionais e consultam os campos cadastrais importados da CVM. A nomenclatura depende do cadastro oficial.</small>
        <button type="button" className="fund-guide-toggle" onClick={() => setShowGuide(value => !value)} aria-expanded={showGuide}><BookOpen size={13}/> Como entender os resultados <ChevronDown size={13}/></button>
        {showGuide ? <div className="fund-guide"><p><strong>Patrimônio líquido:</strong> valor dos ativos do fundo menos suas obrigações na data do informe.</p><p><strong>Valor da cota:</strong> preço contábil de uma cota na data informada; não é necessariamente o preço de negociação.</p><p><strong>Cotistas:</strong> quantidade informada pelo administrador. Quando existem várias subclasses, a contagem não é somada para evitar dupla contagem.</p><p><strong>Data do informe:</strong> dia a que os números se referem, que pode ser anterior à data de consulta.</p></div> : null}
      </form>
      {error && <div className="fund-search-message"><AlertCircle size={16}/><span>{error}</span></div>}
    </section>

    {data?.results?.length ? <section className="fund-results">
      <div className="fund-results-top"><div><span className="eyebrow">BASE OFICIAL</span><h2>{data.results.length} resultados</h2></div><span className="fund-license">Licença ODbL 1.0</span></div>
      {data.results.map(fund => <article className="fund-result" key={fund.cnpj_classe}>
        <div className="fund-result-main"><div className="fund-result-mark"><Building2 size={17}/></div><div><h3>{fund.denomination}</h3><p>CNPJ da classe: <strong>{fund.cnpj_classe}</strong>{fund.codigo_cvm ? ` · Código CVM: ${fund.codigo_cvm}` : ''}</p></div></div>
        <div className="fund-result-tags"><span>{fund.classification || fund.class_type || fund.fund_type || 'Classificação não informada'}</span><span>{fund.situation || 'Situação não informada'}</span></div>
        <div className="fund-result-metrics">
          <div><small>Patrimônio líquido</small><strong>{brl(fund.latest?.net_asset_value)}</strong></div>
          <div><small>Valor da cota</small><strong>{brl(fund.latest?.quota_value)}</strong></div>
          <div><small>Cotistas</small><strong>{integer(fund.latest?.investor_count)}</strong></div>
          <div><small>Data do informe</small><strong>{fund.latest?.competence_date ? new Date(`${fund.latest.competence_date}T12:00:00`).toLocaleDateString('pt-BR') : 'Sem informe'}</strong></div>
        </div>
        <div className="fund-result-meta"><span>Administrador: {fund.administrator || 'Não informado'}</span><span>Gestor: {fund.manager || 'Não informado'}</span><span>Cadastro importado: {fund.source_updated_at ? new Date(`${fund.source_updated_at}T12:00:00`).toLocaleDateString('pt-BR') : '—'}</span></div>
        <button type="button" className="fund-history-toggle" onClick={() => setExpandedFund(current => current === fund.cnpj_classe ? null : fund.cnpj_classe)} aria-expanded={expandedFund === fund.cnpj_classe}><span><Activity size={14}/> {expandedFund === fund.cnpj_classe ? 'Ocultar histórico' : 'Ver evolução histórica'}</span><ChevronDown size={15}/></button>
        {expandedFund === fund.cnpj_classe ? <FundHistory cnpj={fund.cnpj_classe}/> : null}
      </article>)}
      <p className="fund-attribution">Fonte: {data.source}. Dados cadastrais e informes diários sujeitos à data de atualização da CVM. Base derivada sob ODbL 1.0. <a href="https://dados.cvm.gov.br/dataset/fi-cad" target="_blank" rel="noreferrer">Cadastro CVM <ExternalLink size={11}/></a></p>
    </section> : data?.status === 'not_configured' ? <section className="fund-empty-state"><Database size={24}/><strong>Integração ainda não configurada</strong><p>Para consultar dados reais, é necessário conectar o Supabase, aplicar as migrações e importar os arquivos oficiais da CVM.</p><span>Fonte prevista: CVM · Dados Abertos</span></section> : data ? <section className="fund-empty-state"><Database size={24}/><strong>Nenhum resultado para esta pesquisa</strong><p>Confira a grafia ou tente pesquisar por outro trecho do nome ou pelo CNPJ. A consulta depende da base CVM já importada.</p><span>Fonte: CVM · Dados Abertos</span></section> : <section className="fund-empty-state"><SlidersHorizontal size={24}/><strong>Pesquise e refine os fundos</strong><p>Combine nome ou CNPJ com tipo, classificação e situação cadastral. Os resultados mostram patrimônio, cotas, cotistas e data de referência quando disponíveis.</p><span>Fonte: CVM · Dados Abertos</span></section>}
  </div>;
}
