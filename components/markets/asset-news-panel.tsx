'use client';

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Newspaper, RefreshCw, ShieldCheck, CalendarClock, Building2 } from "lucide-react";

type Article = { title: string; url: string; publishedAt: string | null; summary: string | null; source: string; region: string; eventType?: string; relationshipType?: 'ticker' | 'company' | 'institution' };
type Payload = {
  status: string;
  asset: { query: string; articles: Article[] };
  institution: { query: string | null; articles: Article[] };
  official: { query: string; articles: Article[] };
  events: { query: string; articles: Article[] };
  retrievedAt: string;
  source: string;
  errors: string[];
  methodology: string;
  message: string | null;
};
type Tab = "asset" | "institution" | "official" | "events";
type Props = { assetName: string; institutionName?: string | null; assetSymbol?: string; assetType?: string };

const dateLabel = (value: string | null) => value
  ? new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })
  : "Data não informada";

function contextFor(title: string, eventType?: string) {
  const value = title.toLocaleLowerCase("pt-BR");
  if (/dividend|juros sobre capital|jcp|provento|rendimentos/.test(value)) return "Pode afetar a expectativa de distribuição de caixa; confira valor, data-com, pagamento e elegibilidade.";
  if (/balan[cç]o|resultado|lucro|preju[ií]zo|receita/.test(value)) return "Pode alterar a avaliação dos resultados e dos riscos; compare os números com períodos anteriores e expectativas.";
  if (/fato relevante|comunicado ao mercado|assembleia|oferta|emiss[aã]o|subscri[cç][aã]o/.test(value)) return "Pode conter decisões ou condições materiais; leia o documento integral e verifique datas e deliberações.";
  if (/aquisi[cç][aã]o|fus[aã]o|venda de ativos|recupera[cç][aã]o judicial|default|inadimpl[eê]ncia/.test(value)) return "Pode alterar estrutura, operação ou risco do emissor; o efeito depende dos termos e da conclusão do evento.";
  return eventType === "Acontecimento" ? "Relevância ainda não determinada automaticamente. Consulte a matéria original antes de tirar conclusões." : "Verifique o conteúdo original, o estágio do evento e se há impacto confirmado no ativo.";
}

export function AssetNewsPanel({ assetName, institutionName, assetSymbol, assetType = "ativo" }: Props) {
  const [tab, setTab] = useState<Tab>("asset");
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!assetName.trim()) return;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ asset: assetSymbol?.trim() || assetName });
      if (assetSymbol?.trim()) params.set("name", assetName.trim());
      if (institutionName?.trim()) params.set("institution", institutionName.trim());
      const response = await fetch("/api/news/asset/intelligence?" + params.toString(), { cache: "no-store" });
      const result = await response.json() as Payload;
      if (!response.ok) throw new Error(result.message || "Não foi possível consultar a inteligência do ativo.");
      setPayload(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Falha ao consultar notícias e comunicados.");
    } finally {
      setLoading(false);
    }
  }, [assetName, assetSymbol, institutionName]);

  useEffect(() => { void load(); }, [load]);
  const hasInstitution = Boolean(institutionName?.trim());
  const tabs: { id: Tab; label: string; icon: typeof Newspaper; count: number; disabled?: boolean }[] = [
    { id: "asset", label: assetSymbol || assetType, icon: Newspaper, count: payload?.asset.articles.length ?? 0 },
    { id: "institution", label: "Instituição", icon: Building2, count: payload?.institution.articles.length ?? 0, disabled: !hasInstitution },
    { id: "official", label: "Oficiais", icon: ShieldCheck, count: payload?.official.articles.length ?? 0 },
    { id: "events", label: "Eventos", icon: CalendarClock, count: payload?.events.articles.length ?? 0 },
  ];
  const articles = tab === "asset" ? payload?.asset.articles ?? []
    : tab === "institution" ? payload?.institution.articles ?? []
    : tab === "official" ? payload?.official.articles ?? []
    : payload?.events.articles ?? [];

  return (
    <section className="asset-news-panel" aria-label="Central de inteligência do ativo">
      <div className="asset-news-heading">
        <div><span className="equities-kicker">INTELIGÊNCIA DE MERCADO</span><h3><Newspaper size={17}/> Central de inteligência</h3></div>
        <button type="button" className="asset-news-refresh" onClick={() => void load()} disabled={loading} aria-label="Atualizar informações"><RefreshCw size={14} className={loading ? "equities-spin" : ""}/></button>
      </div>
      <div className="asset-news-tabs asset-news-tabs-expanded" role="tablist" aria-label="Categoria das informações">
        {tabs.map(({ id, label, icon: Icon, count, disabled }) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)} disabled={disabled}><Icon size={13}/><span>{label}</span>{payload && <small>{count}</small>}</button>)}
      </div>
      {loading && !payload && <div className="asset-news-state"><RefreshCw size={15} className="equities-spin"/> Consultando publicações dos últimos 90 dias…</div>}
      {error && <div className="asset-news-state error">{error}<button type="button" onClick={() => void load()}>Tentar novamente</button></div>}
      {!loading && payload && articles.length === 0 && <div className="asset-news-state"><Newspaper size={17}/><span>{tab === "institution" && !hasInstitution ? "Não há instituição identificada no cadastro deste ativo." : tab === "official" ? "Nenhuma publicação encontrada nos domínios oficiais monitorados (CVM, B3 e governo)." : tab === "events" ? "Nenhum acontecimento com os termos monitorados foi localizado." : "Nenhuma notícia recente encontrada para este termo."}</span></div>}
      {articles.length > 0 && <div className="asset-news-list">
        {articles.map((article) => <article className="asset-news-item" key={article.url}>
          <div className="asset-news-meta"><span>{tab === "official" ? "Fonte oficial · " : ""}{article.relationshipType === 'ticker' ? 'Ticker · ' : article.relationshipType === 'company' ? 'Empresa · ' : article.relationshipType === 'institution' ? 'Instituição · ' : ''}{article.source}{article.eventType ? " · " + article.eventType : ""}</span><time>{dateLabel(article.publishedAt)}</time></div>
          <a href={article.url} target="_blank" rel="noreferrer">{article.title}<ExternalLink size={13}/></a>
          {article.summary && <p>{article.summary}</p>}
          {tab === "events" && <p className="asset-news-context"><strong>Por que observar:</strong> {contextFor(article.title, article.eventType)}</p>}
        </article>)}
      </div>}
      <p className="asset-news-foot">Fonte: {payload?.source || "Google Notícias · RSS"} · consulta em {payload?.retrievedAt ? new Date(payload.retrievedAt).toLocaleString("pt-BR") : "—"}.</p>
      {payload?.methodology && <p className="asset-news-foot">{payload.methodology}</p>}
      <p className="asset-news-foot">Classificações de eventos usam palavras-chave e não confirmam impacto financeiro. A aba Oficiais filtra domínios CVM, B3 e governo; confirme autenticidade, contexto e conteúdo no documento original. Isto não é recomendação de investimento.</p>
      {payload?.errors?.length ? <p className="asset-news-foot warning">{payload.errors.join(" ")}</p> : null}
    </section>
  );
}
