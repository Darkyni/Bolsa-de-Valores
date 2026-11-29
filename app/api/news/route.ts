import { NextResponse } from "next/server";
import { parseBcbFeed } from "@/lib/news/rss";
import { parseGlobalFeed } from "@/lib/news/global-rss";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type NewsArticle = { title: string; url: string; publishedAt: string | null; summary: string | null; source: string; region: string; kind: "current" | "historical" };
const BCB_URL = "https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias?ano=" + new Date().getFullYear();
const PORTUGUESE_FEEDS = [
  { url: "https://agenciabrasil.ebc.com.br/rss/economia/feed.xml", source: "Agência Brasil", region: "Brasil" },
  { url: "https://agenciabrasil.ebc.com.br/rss/internacional/feed.xml", source: "Agência Brasil", region: "Mundo" },
  { url: "https://www.infomoney.com.br/feed/", source: "InfoMoney", region: "Brasil e mercados" },
  { url: "https://www.cnnbrasil.com.br/feed/", source: "CNN Brasil", region: "Brasil e mundo" },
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

async function fetchFeed(feed: typeof PORTUGUESE_FEEDS[number]): Promise<NewsArticle[]> {
  const response = await fetch(feed.url, { headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" }, next: { revalidate: 900 }, signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error(feed.source + " respondeu HTTP " + response.status);
  return parseGlobalFeed(await response.text(), feed.url, feed.source, feed.region, 12).map((item) => ({ ...item, kind: "current" as const }));
}

export async function GET() {
  const settled = await Promise.allSettled(PORTUGUESE_FEEDS.map(fetchFeed));
  const globalArticles = settled.flatMap((result) => result.status === "fulfilled" ? result.value : []);
  let brazilArticles: NewsArticle[] = [];
  let brazilSource = "Agência Brasil";
  try {
    const response = await fetch(BCB_URL, { headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" }, next: { revalidate: 900 }, signal: AbortSignal.timeout(9000) });
    if (!response.ok) throw new Error("BCB HTTP " + response.status);
    brazilArticles = parseBcbFeed(await response.text(), 20).map((item) => ({ ...item, source: "Banco Central do Brasil", region: "Brasil", kind: "current" }));
    if (!brazilArticles.length) throw new Error("Feed BCB sem itens reconhecíveis.");
    brazilSource = "Banco Central do Brasil";
  } catch { /* Os feeds globais ainda podem fornecer notícias atuais. */ }
  const articles = [...brazilArticles, ...globalArticles].sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0));
  const liveSources = new Set(articles.map((article) => article.source));
  return NextResponse.json({
    status: articles.length ? "ok" : "source_unavailable",
    source: [...liveSources].join(" · ") || "Fontes econômicas",
    sourceUrl: BCB_URL,
    retrievedAt: new Date().toISOString(),
    articles: articles.slice(0, 60),
    historical: HISTORICAL_EVENTS.map((event) => ({ ...event, kind: "historical" as const })),
    coverage: { portugueseFeedsConfigured: PORTUGUESE_FEEDS.length, portugueseFeedsResponded: settled.filter((item) => item.status === "fulfilled").length, brazilSource, sources: [...new Set(PORTUGUESE_FEEDS.map((item) => item.source))], language: "pt-BR" },
    language: "pt-BR",
    message: articles.length ? undefined : "As fontes de notícias estão temporariamente indisponíveis. Os marcos históricos continuam disponíveis.",
  }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600" } });
}
