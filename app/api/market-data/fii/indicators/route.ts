import { NextRequest, NextResponse } from 'next/server';
import { fetchYahooMarketData } from '@/lib/market-data/yahoo-chart';
import { fetchBrapiPublicQuote } from '@/lib/market-data/brapi-public';
import { calculateFundamentalScore } from '@/lib/quantitative/fundamental-score';

export const runtime = 'nodejs';
export const revalidate = 300;
export const maxDuration = 60;
const SYMBOL = /^[A-Z0-9]{5,6}$/;

export async function GET(request: NextRequest) {
  const symbols = [...new Set((request.nextUrl.searchParams.get('symbols') ?? 'MXRF11,HGLG11').split(',').map((item) => item.trim().toUpperCase()).filter(Boolean))];
  if (!symbols.length || symbols.length > 20 || symbols.some((symbol) => !SYMBOL.test(symbol))) {
    return NextResponse.json({ status: 'invalid_request', message: 'Informe de 1 a 20 tickers válidos de fundos imobiliários.', results: [] }, { status: 400 });
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = 'Bearer ' + process.env.BRAPI_API_KEY;
  const url = new URL('https://brapi.dev/api/v2/fii/indicators');
  url.searchParams.set('symbols', symbols.join(','));

  try {
    const response = await fetch(url, { headers, next: { revalidate: 300 }, signal: AbortSignal.timeout(10000) });
    if (response.ok) {
      const payload = await response.json() as { fiis?: Array<Record<string, unknown>>; requestedAt?: string };
      const results = (payload.fiis ?? []).map((item) => ({
        symbol: String(item.symbol ?? ''), name: String(item.name ?? item.symbol ?? ''),
        price: typeof item.price === 'number' ? item.price : null,
        navPerShare: typeof item.navPerShare === 'number' ? item.navPerShare : null,
        priceToNav: typeof item.priceToNav === 'number' ? item.priceToNav : null,
        dividendYield12m: typeof item.dividendYield12m === 'number' ? item.dividendYield12m : null,
        dividendYield1m: typeof item.dividendYield1m === 'number' ? item.dividendYield1m : null,
        monthlyReturn: typeof item.monthlyReturn === 'number' ? item.monthlyReturn : null,
        totalInvestors: typeof item.totalInvestors === 'number' ? item.totalInvestors : null,
        equity: typeof item.equity === 'number' ? item.equity : null,
        totalAssets: typeof item.totalAssets === 'number' ? item.totalAssets : null,
        segmentType: typeof item.segmentType === 'string' ? item.segmentType : null,
        segment: typeof item.segmentoAtuacao === 'string' ? item.segmentoAtuacao : null,
        asOfDate: typeof item.asOfDate === 'string' ? item.asOfDate : null,
      }));
      if (results.length) {
        const scoredResults = results.map((item) => ({
          ...item,
          fundamentalScore: calculateFundamentalScore({
            assetClass: 'fii', source: 'brapi.dev · indicadores de FIIs', asOf: item.asOfDate,
            metrics: {
              priceToNav: item.priceToNav,
              dividendYield12mPct: item.dividendYield12m === null ? null : item.dividendYield12m * 100,
              dividendYield1mPct: item.dividendYield1m === null ? null : item.dividendYield1m * 100,
              equityToAssetsPct: item.totalAssets !== null && item.totalAssets > 0 && item.equity !== null ? item.equity / item.totalAssets * 100 : null,
            },
          }),
        }));
        return NextResponse.json({
        status: 'ok', source: 'brapi.dev · indicadores de FIIs', sourceUrl: 'https://brapi.dev/docs/fiis/indicadores',
        requestedAt: payload.requestedAt ?? new Date().toISOString(), results: scoredResults,
        missingSymbols: symbols.filter((symbol) => !results.some((item) => item.symbol === symbol)),
        methodology: 'P/VP compara preço com valor patrimonial por cota. DY é fração: 0,10 equivale a 10% em 12 meses. A data do informe patrimonial é exibida separadamente.',
      }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' } });
      }
    }
  } catch { /* Fallback público abaixo. */ }

  const results: Array<{ symbol: string; name: string; price: number; navPerShare: null; priceToNav: null; dividendYield12m: null; dividendYield1m: null; monthlyReturn: number | null; totalInvestors: null; equity: null; totalAssets: null; segmentType: null; segment: null; asOfDate: string | null } | null> = new Array(symbols.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(6, symbols.length) }, async () => {
    while (cursor < symbols.length) {
      const index = cursor++;
      const symbol = symbols[index];
      try {
        try {
          const quote = await fetchBrapiPublicQuote(symbol);
          results[index] = { symbol, name: quote.name || symbol, price: quote.price, navPerShare: null, priceToNav: null, dividendYield12m: null, dividendYield1m: null, monthlyReturn: quote.changePercent === null ? null : quote.changePercent / 100, totalInvestors: null, equity: null, totalAssets: null, segmentType: null, segment: null, asOfDate: quote.asOf };
        } catch {
          const quote = await fetchYahooMarketData(symbol, '5d');
          results[index] = { symbol, name: quote.name || symbol, price: quote.price, navPerShare: null, priceToNav: null, dividendYield12m: null, dividendYield1m: null, monthlyReturn: quote.changePercent === null ? null : quote.changePercent / 100, totalInvestors: null, equity: null, totalAssets: null, segmentType: null, segment: null, asOfDate: quote.asOf };
        }
      } catch { results[index] = null; }
    }
  });
  await Promise.all(workers);
  const available = results.filter((item): item is NonNullable<typeof item> => item !== null);
  return NextResponse.json({
    status: available.length ? 'ok' : 'provider_unavailable',
    source: available.length ? 'Yahoo Finance · cotação pública alternativa' : 'Fontes gratuitas indisponíveis',
    sourceUrl: 'https://finance.yahoo.com/', requestedAt: new Date().toISOString(), results: available,
    missingSymbols: symbols.filter((symbol) => !available.some((item) => item.symbol === symbol)),
    methodology: 'Fallback via endpoint público não oficial de gráficos do Yahoo Finance. Informa somente preço e variação. P/VP, dividend yield, patrimônio e cotistas ficam vazios quando não há fonte gratuita validada.',
    message: available.length ? undefined : 'Não foi possível consultar cotações dos FIIs agora. Tente novamente mais tarde; nenhum indicador foi inventado.',
  }, { status: available.length ? 200 : 503, headers: { 'Cache-Control': available.length ? 'public, s-maxage=300, stale-while-revalidate=900' : 'no-store' } });
}
