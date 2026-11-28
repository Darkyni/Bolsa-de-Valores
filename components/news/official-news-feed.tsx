'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Newspaper, RefreshCw, AlertCircle } from 'lucide-react';

type Article = { title: string; url: string; publishedAt: string | null; summary: string | null };
type Payload = { status: string; source: string; sourceUrl: string; retrievedAt?: string; articles: Article[]; message?: string };

export function OfficialNewsFeed() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/news', { cache: 'no-store' });
      const result = await response.json() as Payload;
      if (!response.ok && result.status !== 'empty') throw new Error(result.message || 'Não foi possível carregar as notícias.');
      setData(result);
      if (result.status === 'source_unavailable') setError(result.message || 'Fonte indisponível.');
      else if (!result.articles.length) setError(result.message || 'Nenhuma notícia encontrada.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha ao carregar notícias.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);

  return <section className="official-news">
    <div className="section-heading"><div><span className="eyebrow">FONTE PRIMÁRIA · BRASIL</span><h2>Publicações do Banco Central</h2></div><button className="outline-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/> Atualizar</button></div>
    <div className="tool-intro"><Newspaper size={17}/><p>Manchetes e links publicados pelo Banco Central. O conteúdo completo permanece no site oficial da instituição.</p></div>
    {loading && <p className="source-label">Consultando feed oficial…</p>}
    {error && <div className="fund-search-message"><AlertCircle size={16}/>{error}</div>}
    {data?.articles?.length ? <div className="official-news-list">{data.articles.map((article) => <article className="official-news-item" key={article.url}>
      <div className="official-news-date">{article.publishedAt ? new Date(article.publishedAt).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Recife' }) : 'Data não informada pela fonte'}</div>
      <h3><a href={article.url} target="_blank" rel="noreferrer">{article.title} <ExternalLink size={13}/></a></h3>
      {article.summary && <p>{article.summary}</p>}
    </article>)}</div> : null}
    {data?.retrievedAt && <p className="source-label">Consultado em {new Date(data.retrievedAt).toLocaleString('pt-BR', { timeZone: 'America/Recife' })} · <a href={data.sourceUrl} target="_blank" rel="noreferrer">Feed original</a></p>}
    <p className="fund-attribution">Fonte: Banco Central do Brasil. <a href="https://www.bcb.gov.br/en/about/rssen" target="_blank" rel="noreferrer">Informações oficiais sobre RSS <ExternalLink size={11}/></a>.</p>
  </section>;
}
