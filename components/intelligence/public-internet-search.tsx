'use client';

import { useState, type FormEvent } from 'react';
import { ExternalLink, Search, LoaderCircle, Globe2 } from 'lucide-react';

type SearchResult = {
  id: string;
  title: string;
  url: string;
  publisher: string | null;
  publishedAt: string | null;
  excerpt: string;
  verification: string;
};

type SearchPayload = {
  query: string;
  results: SearchResult[];
  searchedAt: string;
  providers: string[];
  limitations: string[];
};

export function PublicInternetSearch() {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [payload, setPayload] = useState<SearchPayload | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    if (value.length < 2 || loading) return;
    setLoading(true);
    setError('');
    setPayload(null);
    try {
      const response = await fetch('/api/public-search?q=' + encodeURIComponent(value), { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Não foi possível pesquisar nas fontes públicas.');
      setPayload(data as SearchPayload);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Falha ao consultar a internet.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="panel" style={{ padding: 20, marginBottom: 20 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
        <Globe2 size={24} />
        <div>
          <span className="eyebrow">KRYPTON · PESQUISA PÚBLICA</span>
          <h2 style={{ margin: '4px 0' }}>Pesquisar na Internet</h2>
          <p style={{ margin: 0, color: 'var(--muted)' }}>Busca diretamente em fontes públicas. Não depende do acervo interno e não gera respostas artificiais.</p>
        </div>
      </div>
      <form onSubmit={submit} style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
        <label htmlFor="krypton-public-query" style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0,0,0,0)', whiteSpace: 'nowrap', border: 0 }}>O que deseja pesquisar?</label>
        <input id="krypton-public-query" value={query} onChange={event => setQuery(event.target.value)} minLength={2} maxLength={180} placeholder="Pesquise empresas, ativos, economia, tecnologia, notícias..." style={{ flex: 1, minWidth: 0, border: '1px solid var(--border)', borderRadius: 10, padding: '12px 14px', background: 'var(--background, transparent)', color: 'inherit', font: 'inherit' }} />
        <button className="primary-button" type="submit" disabled={loading || query.trim().length < 2} style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
          {loading ? <LoaderCircle size={17} className="animate-spin" /> : <Search size={17} />}
          Pesquisar
        </button>
      </form>
      {error ? <p role="alert" style={{ color: 'var(--danger, #d66)', marginTop: 12 }}>{error}</p> : null}
      {loading ? <p role="status" style={{ color: 'var(--muted)', marginTop: 14 }}>Consultando fontes públicas...</p> : null}
      {payload ? <div style={{ marginTop: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <strong>{payload.results.length} resultados para “{payload.query}”</strong>
          <small style={{ color: 'var(--muted)' }}>Consulta: {new Date(payload.searchedAt).toLocaleString('pt-BR')}</small>
        </div>
        <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
          {payload.results.map(result => <article key={result.id} style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <a href={result.url} target="_blank" rel="noreferrer" style={{ fontWeight: 650, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {result.title} <ExternalLink size={13} />
            </a>
            <div style={{ color: 'var(--muted)', fontSize: 12, marginTop: 4 }}>
              {result.publisher || 'Fonte pública'}{result.publishedAt ? ' · ' + new Date(result.publishedAt).toLocaleDateString('pt-BR') : ''} · {result.verification === 'encyclopedia_secondary_source' ? 'Referência enciclopédica' : result.verification === 'web_search_unverified' ? 'Resultado de busca web não verificado independentemente' : 'Feed de notícias não verificado independentemente'}
            </div>
            <p style={{ margin: '7px 0 0', lineHeight: 1.55 }}>{result.excerpt}</p>
          </article>)}
        </div>
        {payload.limitations.map((item, index) => <p key={index} style={{ color: 'var(--muted)', fontSize: 12, marginTop: 12 }}>{item}</p>)}
      </div> : null}
    </section>
  );
}
