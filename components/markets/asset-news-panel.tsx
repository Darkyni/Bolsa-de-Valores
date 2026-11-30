'use client';

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Newspaper, RefreshCw } from "lucide-react";

type Article = { title: string; url: string; publishedAt: string | null; summary: string | null; source: string; region: string };
type Payload = {
  status: string;
  asset: { query: string; articles: Article[] };
  institution: { query: string | null; articles: Article[] };
  retrievedAt: string;
  source: string;
  errors: string[];
  message: string | null;
};
type Props = { assetName: string; institutionName?: string | null; assetSymbol?: string; assetType?: string };

const dateLabel = (value: string | null) => value
  ? new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })
  : "Data não informada";

export function AssetNewsPanel({ assetName, institutionName, assetSymbol, assetType = "ativo" }: Props) {
  const [tab, setTab] = useState<"asset" | "institution">("asset");
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!assetName.trim()) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ asset: assetSymbol?.trim() || assetName });
      if (institutionName?.trim()) params.set("institution", institutionName.trim());
      const response = await fetch("/api/news/asset?" + params.toString(), { cache: "no-store" });
      const result = await response.json() as Payload;
      if (!response.ok) throw new Error(result.message || "Não foi possível consultar as notícias.");
      setPayload(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao consultar notícias.");
    } finally {
      setLoading(false);
    }
  }, [assetName, institutionName]);

  useEffect(() => { void load(); }, [load]);
  const articles = tab === "asset" ? payload?.asset.articles ?? [] : payload?.institution.articles ?? [];
  const hasInstitution = Boolean(institutionName?.trim());

  return (
    <section className="asset-news-panel" aria-label="Notícias relacionadas">
      <div className="asset-news-heading">
        <div><span className="equities-kicker">INTELIGÊNCIA DE MERCADO</span><h3><Newspaper size={17}/> Notícias relacionadas</h3></div>
        <button type="button" className="asset-news-refresh" onClick={() => void load()} disabled={loading} aria-label="Atualizar notícias"><RefreshCw size={14} className={loading ? "equities-spin" : ""}/></button>
      </div>
      <div className="asset-news-tabs" role="tablist" aria-label="Categoria das notícias">
        <button type="button" role="tab" aria-selected={tab === "asset"} className={tab === "asset" ? "active" : ""} onClick={() => setTab("asset")}>{assetSymbol || assetType}</button>
        <button type="button" role="tab" aria-selected={tab === "institution"} className={tab === "institution" ? "active" : ""} onClick={() => setTab("institution")} disabled={!hasInstitution}>Instituição</button>
      </div>
      {loading && !payload && <div className="asset-news-state"><RefreshCw size={15} className="equities-spin"/> Buscando notícias recentes…</div>}
      {error && <div className="asset-news-state error">{error}<button type="button" onClick={() => void load()}>Tentar novamente</button></div>}
      {!loading && payload && articles.length === 0 && <div className="asset-news-state"><Newspaper size={17}/><span>{tab === "institution" && !hasInstitution ? "Não há instituição identificada no cadastro deste ativo." : "Nenhuma notícia recente encontrada nesta categoria."}</span></div>}
      {articles.length > 0 && <div className="asset-news-list">
        {articles.map((article) => <article className="asset-news-item" key={article.url}>
          <div className="asset-news-meta"><span>{article.source}</span><time>{dateLabel(article.publishedAt)}</time></div>
          <a href={article.url} target="_blank" rel="noreferrer">{article.title}<ExternalLink size={13}/></a>
          {article.summary && <p>{article.summary}</p>}
        </article>)}
      </div>}
      <p className="asset-news-foot">Fonte: {payload?.source || "Google Notícias · RSS"} · consulta em {payload?.retrievedAt ? new Date(payload.retrievedAt).toLocaleString("pt-BR") : "—"}. As notícias são resultados de busca, não análise ou recomendação.</p>
      {payload?.errors?.length ? <p className="asset-news-foot warning">{payload.errors.join(" ")}</p> : null}
    </section>
  );
}
