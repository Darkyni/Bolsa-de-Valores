import { NextRequest, NextResponse } from "next/server";
import { parseGlobalFeed } from "@/lib/news/global-rss";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Article = { title: string; url: string; sourceUrl?: string; publishedAt: string | null; summary: string | null; source: string; region: string; relationshipType?: 'ticker' | 'company' | 'institution' };
const FEED = "https://news.google.com/rss/search";

async function search(query: string): Promise<Article[]> {
  const params = new URLSearchParams({ q: query + " when:90d", hl: "pt-BR", gl: "BR", ceid: "BR:pt-419" });
  const url = FEED + "?" + params.toString();
  const response = await fetch(url, {
    headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
    next: { revalidate: 900 },
    signal: AbortSignal.timeout(8000),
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
  const name = (params.get("name") || "").trim().slice(0, 120);
  const institution = (params.get("institution") || "").trim().slice(0, 120);
  if (asset.length < 2) return NextResponse.json({ status: "invalid_query", message: "Informe o nome ou ticker do ativo." }, { status: 400 });

  const institutionQuery = institution.length >= 2 && institution.toLowerCase() !== asset.toLowerCase() ? institution : "";
  const nameQuery = name.length >= 2 && name.toLowerCase() !== asset.toLowerCase() ? name : "";
  const officialTerm = nameQuery ? '"' + asset + '" OR "' + nameQuery + '"' : asset;
  const tasks = await Promise.allSettled([
    search(asset),
    nameQuery ? search(nameQuery) : Promise.resolve([] as Article[]),
    institutionQuery ? search(institutionQuery) : Promise.resolve([] as Article[]),
    search('"' + officialTerm + '" (site:gov.br/cvm OR site:b3.com.br OR site:gov.br)'),
    search('"' + officialTerm + '" (dividendos OR proventos OR balanço OR resultados OR "fato relevante" OR "comunicado ao mercado" OR assembleia OR aquisição)'),
  ]);
  const result = (index: number) => tasks[index].status === "fulfilled" ? tasks[index].value : [];
  const assetArticles = unique([
    ...result(0).map((article) => ({ ...article, relationshipType: "ticker" as const })),
    ...result(1).map((article) => ({ ...article, relationshipType: "company" as const })),
  ]);
  const institutionArticles = unique(result(2).map((article) => ({ ...article, relationshipType: "institution" as const })));
  const officialArticles = unique(result(3)).filter(isOfficial);
  const eventArticles = unique(result(4)).map((article) => ({ ...article, eventType: eventKind(article.title) }));
  const errors = tasks.flatMap((task, index) => task.status === "rejected" ? [index === 0 ? "Busca por ticker indisponível." : index === 1 ? "Busca por nome da empresa indisponível." : index === 2 ? "Busca da instituição indisponível." : index === 3 ? "Busca em fontes oficiais indisponível." : "Busca de acontecimentos indisponível."] : []);

  return NextResponse.json({
    status: assetArticles.length || institutionArticles.length || officialArticles.length || eventArticles.length ? "ok" : errors.length ? "source_unavailable" : "no_results",
    asset: { query: asset, name: nameQuery || null, articles: assetArticles.slice(0, 12) },
    institution: { query: institutionQuery || null, articles: institutionArticles.slice(0, 10) },
    official: { query: officialTerm, articles: officialArticles.slice(0, 10) },
    events: { query: officialTerm, articles: eventArticles.slice(0, 10) },
    retrievedAt: new Date().toISOString(),
    source: "Google Notícias · RSS; buscas separadas por ticker, nome e instituição",
    errors,
    methodology: "Busca contextual dos últimos 90 dias por ticker e nome do emissor, além da instituição quando informada. A aba oficial só aceita domínios governamentais, CVM ou B3 reconhecidos; eventos são classificados por palavras-chave do título e exigem leitura da matéria original.",
    message: assetArticles.length || institutionArticles.length || officialArticles.length || eventArticles.length ? null : "Nenhuma publicação recente foi encontrada para estes termos.",
  }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
}
