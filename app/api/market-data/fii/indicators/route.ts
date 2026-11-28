import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYMBOL = /^[A-Z0-9]{5,6}$/;

export async function GET(request: NextRequest) {
  const symbols = [...new Set((request.nextUrl.searchParams.get('symbols') ?? 'MXRF11,HGLG11')
    .split(',').map((item) => item.trim().toUpperCase()).filter(Boolean))];

  if (!symbols.length || symbols.length > 20 || symbols.some((symbol) => !SYMBOL.test(symbol))) {
    return NextResponse.json({
      status: 'invalid_request',
      message: 'Informe de 1 a 20 tickers válidos de fundos imobiliários.',
      results: [],
    }, { status: 400 });
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
  const url = new URL('https://brapi.dev/api/v2/fii/indicators');
  url.searchParams.set('symbols', symbols.join(','));

  try {
    const response = await fetch(url, {
      headers,
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      const message = response.status === 403
        ? 'A brapi restringe indicadores detalhados de FIIs por plano. Sem token, a amostra pública é limitada a MXRF11 e HGLG11. Configure BRAPI_API_KEY com um plano que inclua FIIs para ampliar a cobertura.'
        : response.status === 401
          ? 'A chave BRAPI_API_KEY está ausente ou inválida para este endpoint.'
          : `A brapi respondeu HTTP ${response.status} ao consultar indicadores de FIIs.`;
      return NextResponse.json({
        status: 'provider_unavailable',
        message,
        results: [],
        source: 'brapi.dev',
      }, { status: response.status === 429 ? 429 : 503 });
    }

    const payload = await response.json() as {
      fiis?: Array<Record<string, unknown>>;
      requestedAt?: string;
    };

    const results = (payload.fiis ?? []).map((item) => ({
      symbol: String(item.symbol ?? ''),
      name: String(item.name ?? item.symbol ?? ''),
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

    return NextResponse.json({
      status: results.length ? 'ok' : 'no_data',
      source: 'brapi.dev · indicadores de FIIs',
      sourceUrl: 'https://brapi.dev/docs/fiis/indicadores',
      requestedAt: payload.requestedAt ?? new Date().toISOString(),
      results,
      missingSymbols: symbols.filter((symbol) => !results.some((item) => item.symbol === symbol)),
      methodology: 'P/VP compara preço de mercado com valor patrimonial por cota. Dividend yield é uma fração: 0,10 equivale a 10% em 12 meses. A data do informe patrimonial é exibida separadamente.',
    }, { headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' } });
  } catch {
    return NextResponse.json({
      status: 'provider_unavailable',
      message: 'Não foi possível consultar os indicadores dos FIIs neste momento.',
      results: [],
    }, { status: 503 });
  }
}
