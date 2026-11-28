import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const revalidate = 300;

const CRYPTO_ASSETS = [
  { symbol: 'BTC', name: 'Bitcoin' }, { symbol: 'ETH', name: 'Ethereum' },
  { symbol: 'USDT', name: 'Tether' }, { symbol: 'BNB', name: 'BNB' },
  { symbol: 'SOL', name: 'Solana' }, { symbol: 'XRP', name: 'XRP' },
  { symbol: 'USDC', name: 'USDC' }, { symbol: 'ADA', name: 'Cardano' },
  { symbol: 'DOGE', name: 'Dogecoin' }, { symbol: 'TRX', name: 'TRON' },
  { symbol: 'LINK', name: 'Chainlink' }, { symbol: 'AVAX', name: 'Avalanche' },
];

type BrapiFii = { symbol?: string; name?: string; close?: number | null; change?: number | null; change_abs?: number | null; volume?: number | null; market_cap?: number | null; logo?: string | null; segment?: string | null; };

export async function GET(request: NextRequest) {
  const assetClass = request.nextUrl.searchParams.get('class');
  if (assetClass === 'crypto') return NextResponse.json({
    status: 'ok', assetClass, assets: CRYPTO_ASSETS, totalCount: CRYPTO_ASSETS.length,
    source: 'Kraken Spot / CoinGecko', sourceUrl: 'https://www.coingecko.com/en/api',
    requestedAt: new Date().toISOString(),
    methodology: 'Lista inicial de criptoativos de grande capitalização mapeados nas fontes disponíveis. Não representa todo o mercado; cobertura de cotações depende dos pares e do fallback.',
  }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
  if (assetClass !== 'fii') return NextResponse.json({ status: 'invalid_request', message: 'Classe deve ser fii ou crypto.', assets: [] }, { status: 400 });

  const url = new URL('https://brapi.dev/api/quote/list');
  url.searchParams.set('type', 'fund');
  url.searchParams.set('limit', '2000');
  url.searchParams.set('sortBy', 'volume');
  url.searchParams.set('sortOrder', 'desc');
  const headers: Record<string,string> = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
  try {
    const response = await fetch(url, { headers, next: { revalidate: 300 }, signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error(`brapi respondeu HTTP ${response.status}`);
    const payload = await response.json() as { stocks?: BrapiFii[]; results?: BrapiFii[]; requestedAt?: string; totalCount?: number; };
    const assets = (payload.stocks ?? payload.results ?? []).flatMap(item => {
      const symbol = String(item.symbol ?? '').trim().toUpperCase();
      if (!/^[A-Z0-9]{5,6}$/.test(symbol) || !symbol.endsWith('11')) return [];
      return [{
        symbol, name: String(item.name ?? symbol),
        close: typeof item.close === 'number' ? item.close : null,
        changePercent: typeof item.change === 'number' ? item.change : null,
        changeAbsolute: typeof item.change_abs === 'number' ? item.change_abs : null,
        volume: typeof item.volume === 'number' ? item.volume : null,
        marketCap: typeof item.market_cap === 'number' ? item.market_cap : null,
        segment: typeof item.segment === 'string' ? item.segment : null,
      }];
    });
    return NextResponse.json({
      status: assets.length ? 'ok' : 'no_data', assetClass, assets, totalCount: payload.totalCount ?? assets.length,
      requestedAt: payload.requestedAt ?? new Date().toISOString(), source: 'brapi.dev',
      sourceUrl: 'https://brapi.dev/docs/fiis', methodology: 'Catálogo de FIIs conforme classificação do provedor. Cobertura e atualização dependem do plano e dos ativos reconhecidos pela brapi.',
    }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
  } catch (error) {
    return NextResponse.json({ status: 'provider_unavailable', assetClass, assets: [], message: error instanceof Error ? error.message : 'Catálogo de FIIs indisponível.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
