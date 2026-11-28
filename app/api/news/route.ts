import { NextResponse } from "next/server";
import { parseBcbFeed } from "@/lib/news/rss";
import { parseGlobalFeed } from "@/lib/news/global-rss";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type NewsArticle = { title: string; url: string; publishedAt: string | null; summary: string | null; source: string; region: string; kind: "current" | "historical" };
const BCB_URL = "https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias?ano=" + new Date().getFullYear();
const GLOBAL_FEEDS = [
  { url: "https://www.federalreserve.gov/feeds/press_all.xml", source: "Federal Reserve", region: "Estados Unidos" },
  { url: "https://www.imf.org/en/News/RSS?language=eng", source: "Fundo Monetário Internacional", region: "Global" },
  { url: "https://www.ecb.europa.eu/rss/press.html", source: "Banco Central Europeu", region: "Europa" },
  { url: "https://www.worldbank.org/en/news/all?format=rss", source: "Banco Mundial", region: "Global" },
];
const HISTORICAL_EVENTS = [
  { date: "1929-10-24", title: "Grande Depressão: quebra da Bolsa de Nova York", summary: "A crise iniciada em 1929 revelou fragilidades financeiras e bancárias, derrubou a atividade econômica e marcou profundamente a política econômica do século XX.", impact: "Crédito, emprego, comércio internacional e regulação financeira.", source: "Federal Reserve History", url: "https://www.federalreservehistory.org/essays/great-depression" },
  { date: "1973-10-01", title: "Choque do petróleo de 1973", summary: "A forte alta do petróleo elevou custos de energia e produção em vários países e contribuiu para um período de inflação e baixo crescimento em diversas economias.", impact: "Inflação, energia, custos industriais e balança comercial.", source: "Federal Reserve History", url: "https://www.federalreservehistory.org/essays/oil-shock-of-1973-74" },
  { date: "1994-07-01", title: "Plano Real e estabilização monetária no Brasil", summary: "A implantação do real e o conjunto de medidas do Plano Real reduziram a inflação crônica brasileira e mudaram o funcionamento da economia e dos contratos.", impact: "Inflação, moeda, crédito, renda e planejamento de longo prazo.", source: "Banco Central do Brasil", url: "https://www.bcb.gov.br/controleinflacao/planoreal" },
  { date: "1997-07-02", title: "Crise financeira asiática", summary: "Tensões cambiais e financeiras em economias asiáticas se espalharam por mercados emergentes, alterando fluxos de capital e percepção de risco.", impact: "Câmbio, juros, bolsas emergentes e fluxo internacional de capitais.", source: "FMI", url: "https://www.imf.org/external/np/exr/ib/2000/062300.htm" },
  { date: "2008-09-15", title: "Crise financeira global de 2008", summary: "A falência do Lehman Brothers agravou uma crise de crédito que se espalhou pelo sistema financeiro mundial e provocou recessão em muitas economias.", impact: "Bancos, crédito, bolsas, emprego, juros e políticas de estímulo.", source: "Federal Reserve History", url: "https://www.federalreservehistory.org/essays/great-recession-and-its-aftermath" },
  { date: "2020-03-11", title: "Pandemia de COVID-19 e choque econômico", summary: "Restrições sanitárias interromperam atividades, cadeias de suprimentos e mobilidade. Governos e bancos centrais adotaram medidas extraordinárias de apoio.", impact: "Atividade econômica, emprego, dívida pública, inflação e cadeias globais.", source: "FMI", url: "https://www.imf.org/en/Topics/imf-and-covid19" },
  { date: "2022-02-24", title: "Guerra na Ucrânia e choque de commodities", summary: "A guerra e as sanções alteraram fluxos de energia, alimentos e matérias-primas, ampliando incertezas e pressões sobre preços em várias regiões.", impact: "Petróleo, gás, grãos, inflação, comércio e risco geopolítico.", source: "Banco Mundial", url: "https://www.worldbank.org/en/news/press-release/2022/04/26/food-and-energy-price-shocks-from-ukraine-war" },
] as const;

async function fetchFeed(feed: typeof GLOBAL_FEEDS[number]): Promise<NewsArticle[]> {
  const response = await fetch(feed.url, { headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" }, next: { revalidate: 900 }, signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error(feed.source + " respondeu HTTP " + response.status);
  return parseGlobalFeed(await response.text(), feed.url, feed.source, feed.region, 12).map((item) => ({ ...item, kind: "current" as const }));
}
async function getMarketNews(): Promise<NewsArticle[]> {
  const response = await fetch("https://capitalagora.com.br/api/noticias?tema=mercados&limite=20", { headers: { Accept: "application/json" }, next: { revalidate: 600 }, signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error("Capital Agora respondeu HTTP " + response.status);
  const payload = await response.json() as unknown;
  const rows = Array.isArray(payload) ? payload : payload && typeof payload === "object" ? (() => { const data = payload as Record<string, unknown>; return [data.articles, data.noticias, data.results, data.data].find(Array.isArray) as unknown[] | undefined ?? []; })() : [];
  return rows.flatMap((item): NewsArticle[] => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>; const title = row.titulo ?? row.title ?? row.manchete; const rawUrl = row.url ?? row.link;
    if (typeof title !== "string" || typeof rawUrl !== "string") return [];
    try { const url = new URL(rawUrl); if (!["http:", "https:"].includes(url.protocol)) return []; const date = row.published_at ?? row.data ?? row.horario; return [{ title: title.slice(0, 240), url: url.toString(), publishedAt: typeof date === "string" && Number.isFinite(Date.parse(date)) ? new Date(date).toISOString() : null, summary: typeof (row.resumo ?? row.description) === "string" ? String(row.resumo ?? row.description).slice(0, 360) : null, source: String(row.veiculo ?? row.fonte ?? "Capital Agora"), region: "Brasil", kind: "current" }]; } catch { return []; }
  });
}

export async function GET() {
  const settled = await Promise.allSettled(GLOBAL_FEEDS.map(fetchFeed));
  const globalArticles = settled.flatMap((result) => result.status === "fulfilled" ? result.value : []);
  let brazilArticles: NewsArticle[] = [];
  let brazilSource = "Banco Central do Brasil";
  try {
    const response = await fetch(BCB_URL, { headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" }, next: { revalidate: 900 }, signal: AbortSignal.timeout(9000) });
    if (!response.ok) throw new Error("BCB HTTP " + response.status);
    brazilArticles = parseBcbFeed(await response.text(), 20).map((item) => ({ ...item, source: "Banco Central do Brasil", region: "Brasil", kind: "current" }));
    if (!brazilArticles.length) throw new Error("Feed BCB sem itens reconhecíveis.");
  } catch {
    try { brazilArticles = await getMarketNews(); brazilSource = "Capital Agora"; } catch { /* global feeds may still be available */ }
  }
  const articles = [...brazilArticles, ...globalArticles].sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0));
  const liveSources = new Set(articles.map((article) => article.source));
  return NextResponse.json({
    status: articles.length ? "ok" : "source_unavailable",
    source: [...liveSources].join(" · ") || "Fontes econômicas",
    sourceUrl: BCB_URL,
    retrievedAt: new Date().toISOString(),
    articles: articles.slice(0, 60),
    historical: HISTORICAL_EVENTS.map((event) => ({ ...event, kind: "historical" as const })),
    coverage: { globalFeedsConfigured: GLOBAL_FEEDS.length, globalFeedsResponded: settled.filter((item) => item.status === "fulfilled").length, brazilSource, globalSourceNames: GLOBAL_FEEDS.map((item) => item.source) },
    message: articles.length ? undefined : "As fontes de notícias estão temporariamente indisponíveis. Os marcos históricos continuam disponíveis.",
  }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
}
