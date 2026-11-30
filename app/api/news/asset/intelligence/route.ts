import { NextRequest, NextResponse } from "next/server";
import { parseGlobalFeed } from "@/lib/news/global-rss";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Article = { title: string; url: string; sourceUrl?: string; publishedAt: string | null; summary: string | null; source: string; region: string };
const FEED = "https://news.google.com/rss/search";

async function search(query: string): Promise<Article[]> {
  const params = new URLSearchParams({ q: query + " when:90d", hl: "pt-BR", gl: "BR", ceid: "BR:pt-419" });
  const url = FEED + "?" + params.toString();
  const response = await fetch(url, {
    headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
    next: { revalidate: 900 },
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("Google Notícias respondeu HTTP " + response.status);
  return parseGlobalFeed(await response.text(), url, "Google Notícias", "Busca contextual", 15);
}

function unique(items: Article[]) {
  return [...new Map(items.map((item) => [item.url, item])).values()]
    .sort((a, b) => (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0));
}
function isOfficial(article: Article) {
  try {
    const host = new URL(article.sourceUrl || article.url).hostname.toLowerCase().replace(/^www\./, "");
    return host === "gov.br" || host.endsWith(".gov.br") || host === "b3.com.br" || host.endsWith(".b3.com.br") || host === "cvm.gov.br" || host.endsWith(".cvm.gov.br");
  } catch { return false; }
}
function eventKind(title: string) {
  const value = title.toLocaleLowerCase("pt-BR");
  if (/dividend|juros sobre capital|jcp|provento|distribui.{0,12}rendimentos/.test(value)) return "Proventos";
  if (/balan[cç]o|resultado|lucro|preju[ií]zo|receita trimestral|4t\d{2}|1t\d{2}|2t\d{2}|3t\d{2}/.test(value)) return "Resultados";
  if (/fato relevante|comunicado ao mercado|assembleia|oferta|emiss[aã]o|subscri[cç][aã]o/.test(value)) return "Comunicado";
  if (/aquisi[cç][aã]o|fus[aã]o|venda de ativos|recupera[cç][aã]o judicial|default|inadimpl[eê]ncia/.test(value)) return "Evento corporativo";
  return "Acontecimento";
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const asset = (params.get("asset") || "").trim().slice(0, 120);
  const institution = (params.get("institution") || "").trim().slice(0, 120);
  if (asset.length < 2) return NextResponse.json({ status: "invalid_query", message: "Informe o nome ou ticker do ativo." }, { status: 400 });

  const institutionQuery = institution.length >= 2 && institution.toLowerCase() !== asset.toLowerCase() ? institution : "";
  const tasks = await Promise.allSettled([
    search(asset),
    institutionQuery ? search(institutionQuery) : Promise.resolve([] as Article[]),
    search('"' + asset + '" (site:gov.br/cvm OR site:b3.com.br OR site:gov.br)'),
    search('"' + asset + '" (dividendos OR proventos OR balanço OR resultados OR "fato relevante" OR "comunicado ao mercado" OR assembleia OR aquisição)'),
  ]);
  const result = (index: number) => tasks[index].status === "fulfilled" ? tasks[index].value : [];
  const assetArticles = unique(result(0));
  const institutionArticles = unique(result(1));
  const officialArticles = unique(result(2)).filter(isOfficial);
  const eventArticles = unique(result(3)).map((article) => ({ ...article, eventType: eventKind(article.title) }));
  const errors = tasks.flatMap((task, index) => task.status === "rejected" ? [index === 0 ? "Busca do ativo indisponível." : index === 1 ? "Busca da instituição indisponível." : index === 2 ? "Busca em fontes oficiais indisponível." : "Busca de acontecimentos indisponível."] : []);

  return NextResponse.json({
    status: assetArticles.length || institutionArticles.length || officialArticles.length || eventArticles.length ? "ok" : errors.length ? "source_unavailable" : "no_results",
    asset: { query: asset, articles: assetArticles.slice(0, 10) },
    institution: { query: institutionQuery || null, articles: institutionArticles.slice(0, 10) },
    official: { query: asset, articles: officialArticles.slice(0, 10) },
    events: { query: asset, articles: eventArticles.slice(0, 10) },
    retrievedAt: new Date().toISOString(),
    source: "Google Notícias · RSS; seleção de fontes oficiais por domínio",
    errors,
    methodology: "Busca contextual dos últimos 90 dias. A aba oficial só aceita domínios governamentais, CVM ou B3 reconhecidos; eventos são classificados por palavras-chave do título e exigem leitura da matéria original.",
    message: assetArticles.length || institutionArticles.length || officialArticles.length || eventArticles.length ? null : "Nenhuma publicação recente foi encontrada para estes termos.",
  }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
}
