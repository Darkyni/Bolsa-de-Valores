import { NextRequest, NextResponse } from "next/server";
import { parseGlobalFeed } from "@/lib/news/global-rss";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Article = { title: string; url: string; publishedAt: string | null; summary: string | null; source: string; region: string };
const FEED = "https://news.google.com/rss/search";

async function searchNews(query: string): Promise<Article[]> {
  const params = new URLSearchParams({ q: query + " when:30d", hl: "pt-BR", gl: "BR", ceid: "BR:pt-419" });
  const url = FEED + "?" + params.toString();
  const response = await fetch(url, {
    headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
    next: { revalidate: 900 },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error("Google Notícias respondeu HTTP " + response.status);
  return parseGlobalFeed(await response.text(), url, "Google Notícias", "Busca contextual", 12);
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const asset = (params.get("asset") || "").trim().slice(0, 120);
  const institution = (params.get("institution") || "").trim().slice(0, 120);
  if (asset.length < 2) return NextResponse.json({ status: "invalid_query", message: "Informe o nome ou ticker do ativo." }, { status: 400 });

  const [assetResult, institutionResult] = await Promise.allSettled([
    searchNews('"' + asset + '"'),
    institution.length >= 2 && institution.toLowerCase() !== asset.toLowerCase()
      ? searchNews('"' + institution + '"')
      : Promise.resolve([] as Article[]),
  ]);
  const assetArticles = assetResult.status === "fulfilled" ? assetResult.value : [];
  const institutionArticles = institutionResult.status === "fulfilled" ? institutionResult.value : [];
  const unique = (items: Article[]) => [...new Map(items.map((item) => [item.url, item])).values()]
    .sort((a, b) => (Date.parse(b.publishedAt || "") || 0) - (Date.parse(a.publishedAt || "") || 0));
  const errors = [
    assetResult.status === "rejected" ? "Busca do ativo temporariamente indisponível." : null,
    institutionResult.status === "rejected" ? "Busca da instituição temporariamente indisponível." : null,
  ].filter(Boolean);

  return NextResponse.json({
    status: assetArticles.length || institutionArticles.length ? "ok" : errors.length ? "source_unavailable" : "no_results",
    asset: { query: asset, articles: unique(assetArticles).slice(0, 10) },
    institution: { query: institution || null, articles: unique(institutionArticles).slice(0, 10) },
    retrievedAt: new Date().toISOString(),
    source: "Google Notícias · RSS",
    errors,
    message: assetArticles.length || institutionArticles.length ? null : "Nenhuma notícia recente foi encontrada para estes termos. Tente novamente mais tarde.",
  }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
}
