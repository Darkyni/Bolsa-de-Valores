import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type AssetClass = 'equity' | 'fii' | 'crypto';
type Quote = {
  symbol: string;
  name: string;
  price: number;
  currency: string;
  changeAbsolute?: number;
  changePercent?: number;
  volume?: number;
  asOf?: string;
  source: string;
  sourceUrl: string;
  status: 'close' | 'delayed' | 'indicative';
  notes: string[];
};

const SYMBOL = /^[A-Z0-9]{2,15}(?:-[A-Z]{2,5})?$/;
const BRAPI = 'https://brapi.dev/api';

function numberOrUndefined(value: unknown): number | undefined {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function normalizeBrapi(item: Record<string, unknown>, fallback: string, assetClass: AssetClass): Quote | null {
  const data = (item.data && typeof item.data === 'object' ? item.data : item) as Record<string, unknown>;
  const price = numberOrUndefined(data.regularMarketPrice ?? data.price ?? data.close);
  if (price === undefined || price < 0) return null;
  const symbol = String(data.symbol ?? item.symbol ?? fallback).toUpperCase();
  return {
    symbol,
    name: String(data.longName ?? data.shortName ?? data.name ?? symbol),
    price,
    currency: String(data.currency ?? 'BRL').toUpperCase(),
    changeAbsolute: numberOrUndefined(data.regularMarketChange ?? data.change),
    changePercent: numberOrUndefined(data.regularMarketChangePercent ?? data.changePercent),
    volume: numberOrUndefined(data.regularMarketVolume ?? data.volume),
    asOf: typeof data.regularMarketTime === 'string' ? data.regularMarketTime : undefined,
    source: 'brapi.dev',
    sourceUrl: assetClass === 'fii' ? 'https://brapi.dev/docs/fiis' : 'https://brapi.dev/docs/acoes/cotacao',
    status: 'close',
    notes: ['Fonte agregadora independente; não é feed oficial da B3.', 'Horário de referência informado pelo provedor; confirme a defasagem antes de decisões.'],
  };
}

async function getBrapiQuote(symbol: string, assetClass: AssetClass): Promise<Quote | null> {
  const headers: HeadersInit = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
  const url = assetClass === 'fii'
    ? `${BRAPI}/quote/${encodeURIComponent(symbol)}`
    : `${BRAPI}/v2/stocks/quote?symbols=${encodeURIComponent(symbol)}`;
  const response = await fetch(url, { headers, next: { revalidate: 60 }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`brapi respondeu HTTP ${response.status}`);
  const payload = await response.json() as Record<string, unknown>;
  const results = Array.isArray(payload.results) ? payload.results as Record<string, unknown>[] : [];
  return results.length ? normalizeBrapi(results[0], symbol, assetClass) : normalizeBrapi(payload, symbol, assetClass);
}

const COINGECKO_IDS: Record<string, string> = {
  BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', BNB: 'binancecoin',
  XRP: 'ripple', ADA: 'cardano', DOGE: 'dogecoin', USDT: 'tether',
  USDC: 'usd-coin', LINK: 'chainlink', AVAX: 'avalanche-2', DOT: 'polkadot',
};

async function getCryptoQuotes(symbols: string[]): Promise<Quote[]> {
  const apiKey = process.env.COINGECKO_DEMO_API_KEY;
  if (!apiKey) throw new Error('Configure COINGECKO_DEMO_API_KEY para habilitar cotações cripto gratuitas.');
  const ids = symbols.map((symbol) => COINGECKO_IDS[symbol]).filter(Boolean);
  if (!ids.length) return [];
  const url = new URL('https://api.coingecko.com/api/v3/coins/markets');
  url.searchParams.set('vs_currency', 'brl');
  url.searchParams.set('ids', ids.join(','));
  url.searchParams.set('price_change_percentage', '24h');
  const response = await fetch(url, {
    headers: { 'x-cg-demo-api-key': apiKey, Accept: 'application/json' },
    next: { revalidate: 60 },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error(`CoinGecko respondeu HTTP ${response.status}`);
  const rows = await response.json() as Array<Record<string, unknown>>;
  return rows.flatMap((row) => {
    const symbol = String(row.symbol ?? '').toUpperCase();
    const price = numberOrUndefined(row.current_price);
    if (!symbol || price === undefined) return [];
    return [{
      symbol,
      name: String(row.name ?? symbol),
      price,
      currency: 'BRL',
      changePercent: numberOrUndefined(row.price_change_percentage_24h),
      volume: numberOrUndefined(row.total_volume),
      asOf: typeof row.last_updated === 'string' ? row.last_updated : undefined,
      source: 'CoinGecko Demo API',
      sourceUrl: 'https://www.coingecko.com/en/api',
      status: 'indicative' as const,
      notes: ['Preço agregado de mercado em BRL; não representa preço executável em uma exchange específica.'],
    }];
  });
}

export async function GET(request: NextRequest) {
  const assetClass = request.nextUrl.searchParams.get('class') as AssetClass | null;
  const rawSymbols = request.nextUrl.searchParams.get('symbols') ?? '';
  if (!assetClass || !(['equity', 'fii', 'crypto'] as string[]).includes(assetClass)) {
    return NextResponse.json({ status: 'invalid_request', message: 'Classe deve ser equity, fii ou crypto.', results: [] }, { status: 400 });
  }
  const symbols = [...new Set(rawSymbols.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean))];
  if (!symbols.length || symbols.length > 10 || symbols.some((s) => !SYMBOL.test(s))) {
    return NextResponse.json({ status: 'invalid_request', message: 'Informe de 1 a 10 tickers válidos.', results: [] }, { status: 400 });
  }
  const checkedAt = new Date().toISOString();
  try {
    const results = assetClass === 'crypto'
      ? await getCryptoQuotes(symbols)
      : (await Promise.all(symbols.map((symbol) => getBrapiQuote(symbol, assetClass)))).filter((item): item is Quote => item !== null);
    return NextResponse.json({
      status: results.length ? 'ok' : 'no_data',
      assetClass,
      checkedAt,
      sourcePolicy: 'Dados de terceiros para acompanhamento informativo; não são oferta, recomendação ou cotação executável.',
      results,
      missingSymbols: symbols.filter((symbol) => !results.some((item) => item.symbol === symbol)),
    }, { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha ao consultar o provedor.';
    return NextResponse.json({
      status: 'provider_unavailable',
      assetClass,
      checkedAt,
      results: [],
      message,
      setup: assetClass === 'crypto' ? 'Adicione COINGECKO_DEMO_API_KEY nas variáveis de ambiente da Vercel.' : 'A brapi permite testar alguns tickers sem chave; para cobertura maior, configure BRAPI_API_KEY.',
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
