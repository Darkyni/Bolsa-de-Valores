import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYMBOL = /^[A-Z0-9]{2,15}$/;
const RANGES = new Set(['1mo', '3mo']);
const KRAKEN_PAIRS: Record<string, string> = {
  BTC: 'XBTUSD', ETH: 'ETHUSD', SOL: 'SOLUSD', XRP: 'XRPUSD',
  ADA: 'ADAUSD', DOGE: 'XDGUSD', LINK: 'LINKUSD', DOT: 'DOTUSD',
  AVAX: 'AVAXUSD', LTC: 'LTCUSD', BCH: 'BCHUSD', XLM: 'XLMUSD',
};

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const assetClass = request.nextUrl.searchParams.get('class') ?? 'equity';
  const range = request.nextUrl.searchParams.get('range') ?? '3mo';
  if (!SYMBOL.test(symbol) || !RANGES.has(range) || !['equity', 'fii', 'crypto'].includes(assetClass)) {
    return NextResponse.json({ status: 'invalid_request', message: 'Ticker, classe ou período inválido.', points: [] }, { status: 400 });
  }

  try {
    if (assetClass === 'crypto') {
      const pair = KRAKEN_PAIRS[symbol];
      if (!pair) return NextResponse.json({ status: 'symbol_not_found', message: 'Par não disponível na Kraken.', points: [] }, { status: 404 });
      const url = new URL('https://api.kraken.com/0/public/OHLC');
      url.searchParams.set('pair', pair);
      url.searchParams.set('interval', '1440');
      const response = await fetch(url, { next: { revalidate: 300 }, signal: AbortSignal.timeout(12000) });
      if (!response.ok) throw new Error(`Kraken respondeu HTTP ${response.status}`);
      const payload = await response.json() as { error?: string[]; result?: Record<string, unknown> };
      if (payload.error?.length) throw new Error(payload.error.join('; '));
      const rows = Object.values(payload.result ?? {}).find(Array.isArray) as unknown[][] | undefined;
      const days = range === '1mo' ? 31 : 92;
      const cutoff = Math.floor(Date.now() / 1000) - days * 86400;
      const points = (rows ?? []).flatMap((row) => {
        const timestamp = Number(row[0]);
        const close = Number(row[4]);
        if (!Number.isFinite(timestamp) || timestamp < cutoff || !Number.isFinite(close)) return [];
        return [{ date: new Date(timestamp * 1000).toISOString().slice(0, 10), close, volume: Number(row[6]) || null }];
      });
      return NextResponse.json({
        status: points.length ? 'ok' : 'no_data',
        symbol,
        range,
        points,
        requestedAt: new Date().toISOString(),
        source: 'Kraken Spot',
        sourceUrl: 'https://support.kraken.com/br/articles/360000919986-public-endpoint-examples-you-can-try-them-directly-in-a-web-browser-',
        methodology: 'Candles diárias do par negociado na Kraken, em USD; não representam média global de mercado.',
      }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
    }

    const headers: HeadersInit = { Accept: 'application/json' };
    if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
    const url = new URL('https://brapi.dev/api/v2/stocks/historical');
    url.searchParams.set('symbols', symbol);
    url.searchParams.set('range', range);
    url.searchParams.set('interval', '1d');
    url.searchParams.set('sortOrder', 'asc');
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
