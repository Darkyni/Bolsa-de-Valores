import { NextRequest, NextResponse } from "next/server";
import { fetchCapitalList } from "@/lib/market-data/capital-agora";

export const runtime = "nodejs";
export const revalidate = 300;
const CRYPTO_ASSETS = [
  { symbol: "BTC", name: "Bitcoin" }, { symbol: "ETH", name: "Ethereum" }, { symbol: "SOL", name: "Solana" },
  { symbol: "XRP", name: "XRP" }, { symbol: "ADA", name: "Cardano" }, { symbol: "DOGE", name: "Dogecoin" },
  { symbol: "LINK", name: "Chainlink" }, { symbol: "DOT", name: "Polkadot" }, { symbol: "AVAX", name: "Avalanche" },
  { symbol: "LTC", name: "Litecoin" }, { symbol: "BCH", name: "Bitcoin Cash" }, { symbol: "XLM", name: "Stellar" },
];
type Fii = { symbol?: string; name?: string; price?: number | null; changePercent?: number | null; volume?: number | null; totalInvestors?: number | null; priceToNav?: number | null; dividendYield12m?: number | null; navPerShare?: number | null; segmentType?: string | null; segmentoAtuacao?: string | null };
function normalizeCapital(items: Awaited<ReturnType<typeof fetchCapitalList>>) {
  return items.assets.flatMap((item) => {
    const symbol = String(item.symbol ?? "").trim().toUpperCase();
    if (!/^[A-Z0-9]{5,6}$/.test(symbol)) return [];
    return [{ symbol, name: String(item.name ?? symbol), close: item.close ?? null, changePercent: item.changePercent ?? null, volume: item.volume ?? null, totalInvestors: null, priceToNav: item.priceToBook ?? null, dividendYield12m: item.dividendYield ?? null, navPerShare: null, segmentType: item.sector ?? null, segment: item.sector ?? null }];
  });
}
function response(assets: ReturnType<typeof normalizeCapital>, page: number, source: string, sourceUrl: string, requestedAt: string, methodology: string, totalCount = assets.length) {
  return NextResponse.json({ status: assets.length ? "ok" : "no_data", assetClass: "fii", assets, totalCount, currentPage: page, totalPages: assets.length ? 1 : 0, requestedAt, source, sourceUrl, methodology }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
export async function GET(request: NextRequest) {
  const assetClass = request.nextUrl.searchParams.get("class");
  if (assetClass === "crypto") return NextResponse.json({ status: "ok", assetClass, assets: CRYPTO_ASSETS, totalCount: CRYPTO_ASSETS.length, source: "Kraken Spot / CoinGecko", sourceUrl: "https://www.coingecko.com/en/api", requestedAt: new Date().toISOString(), methodology: "Lista inicial de 12 criptoativos mapeados nas fontes disponíveis. Não representa todo o mercado; cobertura depende dos pares e do fallback." }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200" } });
  if (assetClass !== "fii") return NextResponse.json({ status: "invalid_request", message: "Classe deve ser fii ou crypto.", assets: [] }, { status: 400 });
  const page = Math.max(1, Math.min(100, Number(request.nextUrl.searchParams.get("page")) || 1));
  const url = new URL("https://brapi.dev/api/v2/fii/list");
  url.searchParams.set("page", String(page)); url.searchParams.set("limit", "100"); url.searchParams.set("sortBy", "totalInvestors"); url.searchParams.set("sortOrder", "desc");
  const headers: Record<string, string> = { Accept: "application/json" };
  if (process.env.BRAPI_API_KEY) headers.Authorization = "Bearer " + process.env.BRAPI_API_KEY;
  let primaryFailure = "brapi não retornou dados.";
  try {
    const upstream = await fetch(url, { headers, next: { revalidate: 300 }, signal: AbortSignal.timeout(12000) });
    if (!upstream.ok) primaryFailure = "brapi respondeu HTTP " + upstream.status;
    else {
      const payload = await upstream.json() as { fiis?: Fii[]; results?: Fii[]; totalCount?: number; totalPages?: number; currentPage?: number; requestedAt?: string };
      const assets = (payload.fiis ?? payload.results ?? []).flatMap((item) => {
        const symbol = String(item.symbol ?? "").trim().toUpperCase();
        if (!/^[A-Z0-9]{5,6}$/.test(symbol)) return [];
        return [{ symbol, name: String(item.name ?? symbol), close: typeof item.price === "number" ? item.price : null, changePercent: typeof item.changePercent === "number" ? item.changePercent : null, volume: typeof item.volume === "number" ? item.volume : null, totalInvestors: typeof item.totalInvestors === "number" ? item.totalInvestors : null, priceToNav: typeof item.priceToNav === "number" ? item.priceToNav : null, dividendYield12m: typeof item.dividendYield12m === "number" ? item.dividendYield12m : null, navPerShare: typeof item.navPerShare === "number" ? item.navPerShare : null, segmentType: item.segmentType ?? null, segment: item.segmentoAtuacao ?? null }];
      });
      if (assets.length) return NextResponse.json({ status: "ok", assetClass, assets, totalCount: payload.totalCount ?? assets.length, currentPage: payload.currentPage ?? page, totalPages: payload.totalPages ?? 1, requestedAt: payload.requestedAt ?? new Date().toISOString(), source: "brapi.dev", sourceUrl: "https://brapi.dev/docs/fiis/listagem", methodology: "Catálogo de FIIs conforme cobertura do provedor. A listagem é paginada; a tela carrega 100 ativos por página. Dados e indicadores podem variar conforme o plano." }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
      primaryFailure = "brapi respondeu, mas não retornou FIIs válidos para esta página.";
    }
  } catch (error) { primaryFailure = error instanceof Error ? error.message : "Falha ao consultar brapi."; }
  try {
    const fallback = await fetchCapitalList("fiis", 200);
    const assets = normalizeCapital(fallback);
    if (assets.length) return response(assets, 1, fallback.source, "https://capitalagora.com.br/api/fiis", fallback.asOf ?? new Date().toISOString(), "Fallback de fechamento diário. A fonte primária " + primaryFailure + ". Indicadores ausentes permanecem vazios; não são estimados.");
    throw new Error("Capital Agora respondeu sem FIIs válidos.");
  } catch (fallbackError) {
    const fallbackMessage = fallbackError instanceof Error ? fallbackError.message : "Falha na fonte alternativa.";
    return NextResponse.json({ status: "provider_unavailable", assetClass, assets: [], sourcesTried: ["brapi.dev", "Capital Agora"], message: "Não foi possível carregar o catálogo de FIIs. " + primaryFailure + " Fonte alternativa: " + fallbackMessage + ". Tente novamente mais tarde; nenhum valor foi substituído por zero." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
