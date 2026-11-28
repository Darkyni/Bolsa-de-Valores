import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYMBOL = /^[A-Z0-9]{2,15}$/;
const RANGES = new Set(['1mo', '3mo']);

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const range = request.nextUrl.searchParams.get('range') ?? '3mo';
  if (!SYMBOL.test(symbol) || !RANGES.has(range)) {
    return NextResponse.json({ status: 'invalid_request', message: 'Ticker ou período inválido.', points: [] }, { status: 400 });
  }
  const headers: HeadersInit = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
  const url = new URL('https://brapi.dev/api/v2/stocks/historical');
  url.searchParams.set('symbols', symbol);
  url.searchParams.set('range', range);
  url.searchParams.set('interval', '1d');
  url.searchParams.set('sortOrder', 'asc');
  try {
    const response = await fetch(url, { headers, next: { revalidate: 900 }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      return NextResponse.json({ status: 'provider_unavailable', message: `brapi respondeu HTTP ${response.status}; verifique a cobertura do ticker e o plano.`, points: [] }, { status: response.status === 429 ? 429 : 503 });
    }
    const payload = await response.json() as { results?: Array<{ symbol?: string; data?: { historicalDataPrice?: Array<Record<string, unknown>> } }>; requestedAt?: string };
    const item = payload.results?.[0];
    const points = (item?.data?.historicalDataPrice ?? []).flatMap((point) => {
      const timestamp = typeof point.date === 'number' ? point.date : Number(point.date);
      const close = typeof point.adjustedClose === 'number' ? point.adjustedClose : typeof point.close === 'number' ? point.close : null;
      if (!Number.isFinite(timestamp) || close === null || !Number.isFinite(close)) return [];
      return [{ date: new Date(timestamp * 1000).toISOString().slice(0, 10), close, volume: typeof point.volume === 'number' ? point.volume : null }];
    });
    return NextResponse.json({
      status: points.length ? 'ok' : 'no_data',
      symbol: item?.symbol ?? symbol,
      range,
      points,
      requestedAt: payload.requestedAt ?? new Date().toISOString(),
      source: 'brapi.dev',
      sourceUrl: 'https://brapi.dev/docs/acoes/historico',
      methodology: 'Série diária; usa adjustedClose quando disponível, que considera proventos e eventos corporativos segundo a documentação do provedor.',
    }, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' } });
  } catch {
    return NextResponse.json({ status: 'provider_unavailable', message: 'Não foi possível consultar o histórico neste momento.', points: [] }, { status: 503 });
  }
}
