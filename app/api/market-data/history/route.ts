import { NextRequest, NextResponse } from 'next/server';
import { fetchYahooMarketData } from '@/lib/market-data/yahoo-chart';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYMBOL = /^[A-Z0-9]{2,15}$/;
const RANGES = new Set(['1mo', '3mo']);
const COINGECKO_IDS: Record<string, string> = {
  BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', XRP: 'ripple', ADA: 'cardano', DOGE: 'dogecoin',
  LINK: 'chainlink', DOT: 'polkadot', AVAX: 'avalanche-2', LTC: 'litecoin', BCH: 'bitcoin-cash', XLM: 'stellar',
};
const KRAKEN_PAIRS: Record<string, string> = {
  BTC: 'XBTUSD', ETH: 'ETHUSD', SOL: 'SOLUSD', XRP: 'XRPUSD',
  ADA: 'ADAUSD', DOGE: 'XDGUSD', LINK: 'LINKUSD', DOT: 'DOTUSD',
  AVAX: 'AVAXUSD', LTC: 'LTCUSD', BCH: 'BCHUSD', XLM: 'XLMUSD',
};

type HistoryPoint = { date: string; close: number; volume: number | null };

async function getCoinGeckoHistory(symbol: string, range: '1mo' | '3mo'): Promise<HistoryPoint[]> {
  const id = COINGECKO_IDS[symbol];
  if (!id) throw new Error('Ativo não mapeado no CoinGecko');
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (process.env.COINGECKO_DEMO_API_KEY) headers['x-cg-demo-api-key'] = process.env.COINGECKO_DEMO_API_KEY;
  const url = new URL('https://api.coingecko.com/api/v3/coins/' + id + '/market_chart');
  url.searchParams.set('vs_currency', 'usd');
  url.searchParams.set('days', range === '1mo' ? '30' : '90');
  const response = await fetch(url, { headers, next: { revalidate: 900 }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('CoinGecko respondeu HTTP ' + response.status);
  const payload = await response.json() as {
    prices?: Array<[number, number]>;
    total_volumes?: Array<[number, number]>;
  };
  const volumes = new Map((payload.total_volumes ?? []).map(([timestamp, value]) => [
    new Date(timestamp).toISOString().slice(0, 10), value,
  ]));
  return (payload.prices ?? []).flatMap(([timestamp, close]) => {
    if (!Number.isFinite(timestamp) || !Number.isFinite(close)) return [];
    const date = new Date(timestamp).toISOString().slice(0, 10);
    return [{ date, close, volume: volumes.get(date) ?? null }];
  });
}

function normalizeHistoryRows(rows: Array<Record<string, unknown>>, cutoff: number): HistoryPoint[] {
  return rows.flatMap((point) => {
    const timestamp = typeof point.date === 'number' ? point.date : Number(point.date);
    const close = typeof point.adjustedClose === 'number'
      ? point.adjustedClose
      : typeof point.close === 'number' ? point.close : null;
    if (!Number.isFinite(timestamp) || timestamp < cutoff || close === null || !Number.isFinite(close)) return [];
    return [{
      date: new Date(timestamp * 1000).toISOString().slice(0, 10),
      close,
      volume: typeof point.volume === 'number' ? point.volume : null,
    }];
  });
}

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
      let points: HistoryPoint[] = [];
      let source = 'Kraken Spot';
      let sourceUrl = 'https://support.kraken.com/br/articles/360000919986-public-endpoint-examples-you-can-try-them-directly-in-a-web-browser-';
      let methodology = 'Candles diárias do par negociado na Kraken, em USD; não representam média global de mercado.';
      try {
        if (!pair) throw new Error('Par não disponível na Kraken.');
        const url = new URL('https://api.kraken.com/0/public/OHLC');
        url.searchParams.set('pair', pair);
        url.searchParams.set('interval', '1440');
        const response = await fetch(url, { next: { revalidate: 300 }, signal: AbortSignal.timeout(12000) });
        if (!response.ok) throw new Error('Kraken respondeu HTTP ' + response.status);
        const payload = await response.json() as { error?: string[]; result?: Record<string, unknown> };
        if (payload.error?.length) throw new Error(payload.error.join('; '));
        const rows = Object.values(payload.result ?? {}).find(Array.isArray) as unknown[][] | undefined;
        const days = range === '1mo' ? 31 : 92;
        const cutoff = Math.floor(Date.now() / 1000) - days * 86400;
        points = (rows ?? []).flatMap((row) => {
          const timestamp = Number(row[0]);
          const close = Number(row[4]);
          if (!Number.isFinite(timestamp) || timestamp < cutoff || !Number.isFinite(close)) return [];
          return [{ date: new Date(timestamp * 1000).toISOString().slice(0, 10), close, volume: Number(row[6]) || null }];
        });
        if (!points.length) throw new Error('Kraken não retornou candles para este par.');
      } catch {
        points = await getCoinGeckoHistory(symbol, range as '1mo' | '3mo');
        source = 'CoinGecko API';
        sourceUrl = 'https://www.coingecko.com/en/api';
        methodology = 'Histórico agregado de mercado em USD via CoinGecko; fallback público sujeito a limites dinâmicos. Não é série de uma exchange específica.';
      }
      return NextResponse.json({
        status: points.length ? 'ok' : 'no_data', symbol, range, points,
        requestedAt: new Date().toISOString(), source, sourceUrl, methodology,
      }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
    }

    const headers: Record<string, string> = { Accept: 'application/json' };
    if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
    const days = range === '1mo' ? 31 : 92;
    const cutoff = Math.floor(Date.now() / 1000) - days * 86400;
    const url = new URL(assetClass === 'fii'
      ? 'https://brapi.dev/api/v2/fii/historical'
      : 'https://brapi.dev/api/v2/stocks/historical');
    url.searchParams.set('symbols', symbol);
    url.searchParams.set('sortOrder', 'asc');
    if (assetClass === 'fii') {
      const startDate = new Date(Date.now() - days * 86400 * 1000).toISOString().slice(0, 10);
      url.searchParams.set('startDate', startDate);
      url.searchParams.set('endDate', new Date().toISOString().slice(0, 10));
    } else {
      url.searchParams.set('range', range);
      url.searchParams.set('interval', '1d');
    }

    const response = await fetch(url, { headers, next: { revalidate: 900 }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      try {
        const fallback = await fetchYahooMarketData(symbol, range as '1mo' | '3mo');
        return NextResponse.json({
          status: fallback.points.length ? 'ok' : 'no_data',
          symbol, range, points: fallback.points,
          requestedAt: new Date().toISOString(),
          source: 'Yahoo Finance · gráfico público alternativo',
          sourceUrl: 'https://finance.yahoo.com/',
          methodology: 'Histórico diário obtido pelo endpoint público não oficial do Yahoo Finance. Pode sofrer alterações, atrasos ou bloqueios; não é feed oficial da B3.',
        }, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' } });
      } catch {
        return NextResponse.json({
          status: 'provider_unavailable',
          message: `brapi respondeu HTTP ${response.status} e a fonte alternativa não retornou histórico para ${symbol}. Tente novamente mais tarde.`,
          points: [],
        }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
      }
    }

    type HistoricalItem = {
      symbol?: string;
      data?: { historicalDataPrice?: Array<Record<string, unknown>> };
      historicalDataPrice?: Array<Record<string, unknown>>;
    };
    const payload = await response.json() as {
      results?: HistoricalItem[];
      fiis?: HistoricalItem[];
      requestedAt?: string;
    };
    const item = assetClass === 'fii' ? payload.fiis?.[0] : payload.results?.[0];
    const points = normalizeHistoryRows(item?.data?.historicalDataPrice ?? item?.historicalDataPrice ?? [], cutoff);
    return NextResponse.json({
      status: points.length ? 'ok' : 'no_data',
      symbol: item?.symbol ?? symbol,
      range,
      points,
      requestedAt: payload.requestedAt ?? new Date().toISOString(),
      source: 'brapi.dev',
      sourceUrl: assetClass === 'fii' ? 'https://brapi.dev/docs/fiis/historico' : 'https://brapi.dev/docs/acoes/historico',
      methodology: 'Série diária em reais; usa adjustedClose quando disponível, que considera proventos e eventos corporativos conforme a documentação do provedor.',
    }, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' } });
  } catch (error) {
    if (assetClass === 'equity' || assetClass === 'fii') {
      try {
        const fallback = await fetchYahooMarketData(symbol, range as '1mo' | '3mo');
        return NextResponse.json({
          status: fallback.points.length ? 'ok' : 'no_data', symbol, range, points: fallback.points,
          requestedAt: new Date().toISOString(), source: 'Yahoo Finance · gráfico público alternativo',
          sourceUrl: 'https://finance.yahoo.com/',
          methodology: 'Histórico diário obtido pelo endpoint público não oficial do Yahoo Finance; sujeito a alterações, atraso ou bloqueio.',
        }, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' } });
      } catch { /* Return a clear unavailable state below. */ }
    }
    const message = error instanceof Error ? error.message : 'Não foi possível consultar o histórico neste momento.';
    return NextResponse.json({ status: 'provider_unavailable', message, points: [] }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
