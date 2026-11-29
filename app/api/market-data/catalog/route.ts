import { NextRequest, NextResponse } from "next/server";
import { fetchYahooMarketData } from "@/lib/market-data/yahoo-chart";
import { fetchBrapiPublicQuote } from "@/lib/market-data/brapi-public";

export const runtime = "nodejs";
export const revalidate = 900;

const CRYPTO_ASSETS = [
  { symbol: "BTC", name: "Bitcoin" }, { symbol: "ETH", name: "Ethereum" }, { symbol: "SOL", name: "Solana" },
  { symbol: "XRP", name: "XRP" }, { symbol: "ADA", name: "Cardano" }, { symbol: "DOGE", name: "Dogecoin" },
  { symbol: "LINK", name: "Chainlink" }, { symbol: "DOT", name: "Polkadot" }, { symbol: "AVAX", name: "Avalanche" },
  { symbol: "LTC", name: "Litecoin" }, { symbol: "BCH", name: "Bitcoin Cash" }, { symbol: "XLM", name: "Stellar" },
];

const FII_UNIVERSE = [
  ["MXRF11","Maxi Renda"],["HGLG11","CSHG Logística"],["KNRI11","Kinea Renda Imobiliária"],["XPML11","XP Malls"],
  ["VISC11","Vinci Shopping Centers"],["HGBS11","Hedge Brasil Shopping"],["XPLG11","XP Log"],["BTLG11","BTG Pactual Logística"],
  ["LVBI11","VBI Logístico"],["BRCO11","Bresco Logística"],["RBRP11","RBR Properties"],["HGRE11","Pátria Escritórios"],
  ["PVBI11","VBI Prime Properties"],["JSRE11","JS Real Estate"],["RECT11","REC Renda Imobiliária"],["RCRB11","Rio Bravo Renda Corporativa"],
  ["KNCR11","Kinea Rendimentos"],["KNIP11","Kinea Índices de Preços"],["IRDM11","Iridium Recebíveis"],["CPTS11","Capitânia Securities"],
  ["RBRR11","RBR Rendimento High Grade"],["VGIR11","Valora RE III"],["KNSC11","Kinea Securities"],["RECR11","REC Recebíveis"],
  ["MCCI11","Mauá Capital Recebíveis"],["RZTR11","Riza Terrax"],["TGAR11","TG Ativo Real"],["HCTR11","Hectare CE"],
  ["DEVA11","Devant Recebíveis"],["BCFF11","BTG Fundo de Fundos"],["RBRF11","RBR Alpha"],["KFOF11","Kinea FoF"],
  ["KISU11","Kilima Suno 30"],["HSML11","HSI Malls"],["GGRC11","GGR Covepi Renda"],["TRXF11","TRX Real Estate"],
  ["PATL11","Pátria Logística"],["ALZR11","Alianza Trust Renda"],["HGRU11","Pátria Renda Urbana"],["OUJP11","Ourinvest JPP"],
  ["VILG11","Vinci Logística"],["MALL11","Malls Brasil Plural"],["RBVA11","Rio Bravo Renda Varejo"],["SARE11","Santander Renda de Aluguéis"],
  ["BCRI11","Banestes Recebíveis"],["CVBI11","VBI CRI"],["RZAK11","Riza Akin"],["GARE11","Guardian Real Estate"],
].map(([symbol,name]) => ({ symbol, name }));

async function withConcurrency<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const output: R[] = new Array(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      output[index] = await task(items[index]);
    }
  });
  await Promise.all(workers);
  return output;
}

export async function GET(request: NextRequest) {
  const assetClass = request.nextUrl.searchParams.get("class");
  if (assetClass === "crypto") return NextResponse.json({ status: "ok", assetClass, assets: CRYPTO_ASSETS, totalCount: CRYPTO_ASSETS.length, source: "Kraken Spot / CoinGecko", sourceUrl: "https://www.coingecko.com/en/api", requestedAt: new Date().toISOString(), methodology: "Lista inicial de criptoativos mapeados nas fontes disponíveis." }, { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=7200" } });
  if (assetClass !== "fii") return NextResponse.json({ status: "invalid_request", message: "Classe deve ser fii ou crypto.", assets: [] }, { status: 400 });

  const search = (request.nextUrl.searchParams.get("search") ?? "").trim().toLocaleUpperCase("pt-BR");
  const page = Math.max(1, Math.min(100, Number(request.nextUrl.searchParams.get("page")) || 1));
  const headers: Record<string, string> = { Accept: "application/json" };
  if (process.env.BRAPI_API_KEY) headers.Authorization = "Bearer " + process.env.BRAPI_API_KEY;
  const url = new URL("https://brapi.dev/api/v2/fii/list");
  url.searchParams.set("page", String(page));
  url.searchParams.set("limit", "100");
  url.searchParams.set("sortBy", "totalInvestors");
  url.searchParams.set("sortOrder", "desc");

  try {
    const upstream = await fetch(url, { headers, next: { revalidate: 900 }, signal: AbortSignal.timeout(10000) });
    if (upstream.ok) {
      const payload = await upstream.json() as { fiis?: Array<Record<string, unknown>>; results?: Array<Record<string, unknown>>; totalCount?: number; totalPages?: number; currentPage?: number; requestedAt?: string };
      const assets = (payload.fiis ?? payload.results ?? []).flatMap((item) => {
        const symbol = String(item.symbol ?? "").trim().toUpperCase();
        if (!/^[A-Z0-9]{5,6}$/.test(symbol)) return [];
        return [{ symbol, name: String(item.name ?? symbol), close: typeof item.price === "number" ? item.price : null, changePercent: typeof item.changePercent === "number" ? item.changePercent : null, volume: typeof item.volume === "number" ? item.volume : null, totalInvestors: typeof item.totalInvestors === "number" ? item.totalInvestors : null, priceToNav: typeof item.priceToNav === "number" ? item.priceToNav : null, dividendYield12m: typeof item.dividendYield12m === "number" ? item.dividendYield12m : null, navPerShare: typeof item.navPerShare === "number" ? item.navPerShare : null, segmentType: item.segmentType ?? null, segment: item.segmentoAtuacao ?? null, administrator: typeof item.administrator === 'string' ? item.administrator : null, manager: typeof item.manager === 'string' ? item.manager : null }];
      });
      if (assets.length) return NextResponse.json({ status: "ok", assetClass, assets, totalCount: payload.totalCount ?? assets.length, currentPage: payload.currentPage ?? page, totalPages: payload.totalPages ?? 1, requestedAt: payload.requestedAt ?? new Date().toISOString(), source: "brapi.dev", sourceUrl: "https://brapi.dev/docs/fiis/listagem", methodology: "Catálogo e indicadores conforme cobertura e plano do provedor." }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" } });
    }
  } catch { /* The no-key fallback below keeps the catalog usable. */ }

  const universe = FII_UNIVERSE.filter((item) => !search || item.symbol.includes(search) || item.name.toLocaleUpperCase("pt-BR").includes(search));
  const quoted = await withConcurrency(universe, 8, async (item) => {
    try {
      const quote = await fetchBrapiPublicQuote(item.symbol);
      return { symbol: item.symbol, name: item.name, close: quote.price, changePercent: quote.changePercent, volume: quote.volume, totalInvestors: null, priceToNav: null, dividendYield12m: null, navPerShare: null, segmentType: null, segment: null, administrator: null, manager: null, asOf: quote.asOf };
    } catch {
      try {
        const quote = await fetchYahooMarketData(item.symbol, "5d");
        return { symbol: item.symbol, name: item.name, close: quote.price, changePercent: quote.changePercent, volume: quote.volume, totalInvestors: null, priceToNav: null, dividendYield12m: null, navPerShare: null, segmentType: null, segment: null, asOf: quote.asOf };
      } catch {
        return { symbol: item.symbol, name: item.name, close: null, changePercent: null, volume: null, totalInvestors: null, priceToNav: null, dividendYield12m: null, navPerShare: null, segmentType: null, segment: null, administrator: null, manager: null, asOf: null };
      }
    }
  });
  const assets = quoted.slice((page - 1) * 100, page * 100);
  const hasPrices = assets.some((item) => item.close !== null);
  return NextResponse.json({
    status: assets.length ? "ok" : "no_data", assetClass, assets, totalCount: quoted.length, currentPage: page, totalPages: Math.max(1, Math.ceil(quoted.length / 100)),
    requestedAt: new Date().toISOString(), source: hasPrices ? "Yahoo Finance · gráfico público (fallback)" : "Catálogo local de acompanhamento",
    sourceUrl: "https://finance.yahoo.com/", methodology: "Fallback sem chave com uma seleção de FIIs conhecidos. Preços consultados no endpoint público não oficial de gráficos do Yahoo Finance; pode haver atraso, bloqueio ou mudança. P/VP, DY, cotistas e patrimônio ficam vazios quando não há fonte validada. Esta seleção não é um catálogo completo da B3.",
    coverage: "Lista alternativa de acompanhamento; os indicadores não publicados permanecem indisponíveis, nunca são estimados.",
  }, { headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" } });
}
