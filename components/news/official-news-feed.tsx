'use client';

import { useCallback, useEffect, useState } from 'react';
import { ExternalLink, Newspaper, RefreshCw, AlertCircle, Globe2, History } from 'lucide-react';

type Article = { title: string; url: string; publishedAt: string | null; summary: string | null; source?: string; region?: string };
type Historical = { date: string; title: string; summary: string; impact: string; source: string; url: string };
type Payload = { status: string; source: string; sourceUrl: string; retrievedAt?: string; articles: Article[]; historical?: Historical[]; coverage?: { globalFeedsResponded: number; globalFeedsConfigured: number }; message?: string };

export function OfficialNewsFeed() {
  const [data, setData] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showHistory, setShowHistory] = useState(true);
  const [region, setRegion] = useState('Todas');
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/news', { cache: 'no-store' });
      const result = await response.json() as Payload;
      if (!response.ok && result.status !== 'source_unavailable') throw new Error(result.message || 'Não foi possível carregar as notícias.');
      setData(result);
      if (result.status === 'source_unavailable') setError(result.message || 'Fontes temporariamente indisponíveis.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Falha ao carregar notícias.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  const regions = ['Todas', ...new Set((data?.articles ?? []).map((article) => article.region || 'Global'))];
  const articles = (data?.articles ?? []).filter((article) => region === 'Todas' || (article.region || 'Global') === region);

  return <section className="official-news">
    <div className="section-heading"><div><span className="eyebrow">INFORMAÇÃO · BRASIL E MUNDO</span><h2>Panorama econômico</h2></div><button className="outline-button" onClick={() => void refresh()} disabled={loading}><RefreshCw size={14}/> Atualizar</button></div>
    <div className="tool-intro"><Globe2 size={17}/><p>Notícias de bancos centrais e instituições econômicas, com links para as fontes originais. As matérias são informativas: o impacto econômico depende do contexto e não representa previsão de mercado.</p></div>
    {data?.coverage && <p className="source-label">Fontes globais consultadas: {data.coverage.globalFeedsResponded} de {data.coverage.globalFeedsConfigured} · Atualização automática em intervalos de 15 minutos.</p>}
    {loading && <p className="source-label">Consultando fontes brasileiras e internacionais…</p>}
    {error && <div className="fund-search-message"><AlertCircle size={16}/>{error}</div>}
    <div className="news-filter-row">{regions.map((item) => <button type="button" key={item} className={region === item ? 'selected' : ''} onClick={() => setRegion(item)}>{item}</button>)}</div>
    {articles.length ? <div className="official-news-list">{articles.map((article) => <article className="official-news-item" key={article.url}>
      <div className="official-news-date">{article.publishedAt ? new Date(article.publishedAt).toLocaleString('pt-BR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Recife' }) : 'Data não informada'} · {article.region || 'Brasil'}</div>
      <h3><a href={article.url} target="_blank" rel="noreferrer">{article.title} <ExternalLink size={13}/></a></h3>
      {article.summary && <p>{article.summary}</p>}
      <small className="news-source-name">{article.source || 'Fonte original'}</small>
    </article>)}</div> : !loading ? <p className="source-label">Nenhuma notícia disponível para este filtro no momento.</p> : null}
    <section className="news-history">
      <button type="button" className="news-history-toggle" onClick={() => setShowHistory((value) => !value)} aria-expanded={showHistory}><span><History size={17}/> Marcos históricos que mudaram a economia</span><span>{showHistory ? 'Ocultar' : 'Ver arquivo'}</span></button>
      {showHistory && <><p className="news-history-intro">Eventos passados ajudam a entender como crises, decisões políticas e choques globais podem atravessar fronteiras e influenciar inflação, juros, moedas e investimentos. Isto é um arquivo educativo, não um feed de notícias antigas em tempo real.</p><div className="news-history-grid">{(data?.historical ?? []).map((event) => <article className="news-history-card" key={event.date}><small>{new Date(event.date + 'T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}</small><h3>{event.title}</h3><p>{event.summary}</p><div><strong>Possíveis canais de impacto</strong><span>{event.impact}</span></div><a href={event.url} target="_blank" rel="noreferrer">{event.source} <ExternalLink size={12}/></a></article>)}</div></>}
    </section>
    {data?.retrievedAt && <p className="source-label">Consultado em {new Date(data.retrievedAt).toLocaleString('pt-BR', { timeZone: 'America/Recife' })} · Dados sujeitos à disponibilidade dos feeds.</p>}
    <p className="fund-attribution">Fontes: Banco Central do Brasil, Federal Reserve, FMI, Banco Central Europeu, Banco Mundial e Capital Agora quando aplicável. As matérias completas permanecem nos sites de origem.</p>
  </section>;
}
