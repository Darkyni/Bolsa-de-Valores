import { NextRequest, NextResponse } from 'next/server';
import { fetchYahooMarketData } from '@/lib/market-data/yahoo-chart';
import { fetchBrapiPublicQuote } from '@/lib/market-data/brapi-public';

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
  delayedMinutes?: number;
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
    status: 'delayed',
    delayedMinutes: 30,
    notes: ['Fonte agregadora independente; não é feed oficial da B3.', 'Horário de referência informado pelo provedor; confirme a defasagem antes de decisões.'],
  };
}

async function getBrapiQuote(symbol: string, assetClass: AssetClass): Promise<Quote | null> {
  const headers: Record<string,string> = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
  const url = assetClass === 'fii'
    ? `${BRAPI}/quote/${encodeURIComponent(symbol)}`
    : `${BRAPI}/v2/stocks/quote?symbols=${encodeURIComponent(symbol)}`;
  const response = await fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`brapi respondeu HTTP ${response.status}`);
  const payload = await response.json() as Record<string, unknown>;
  const results = Array.isArray(payload.results) ? payload.results as Record<string, unknown>[] : [];
  const normalized = results.length ? normalizeBrapi(results[0], symbol, assetClass) : normalizeBrapi(payload, symbol, assetClass);
  if (!normalized) throw new Error(`brapi não retornou cotação válida para ${symbol}`);
  return normalized;
}

const COINGECKO_IDS: Record<string,string> = {
 BTC:'bitcoin',ETH:'ethereum',SOL:'solana',XRP:'ripple',ADA:'cardano',DOGE:'dogecoin',
 LINK:'chainlink',DOT:'polkadot',AVAX:'avalanche-2',LTC:'litecoin',BCH:'bitcoin-cash',XLM:'stellar',
};

const KRAKEN_PAIRS: Record<string, string> = {
  BTC: 'XBTUSD', ETH: 'ETHUSD', SOL: 'SOLUSD', XRP: 'XRPUSD',
  ADA: 'ADAUSD', DOGE: 'XDGUSD', LINK: 'LINKUSD', DOT: 'DOTUSD',
  AVAX: 'AVAXUSD', LTC: 'LTCUSD', BCH: 'BCHUSD', XLM: 'XLMUSD',
};

async function getCryptoQuotes(symbols: string[]): Promise<Quote[]> {
  const pairs = symbols.map((symbol) => KRAKEN_PAIRS[symbol]).filter(Boolean);
  if (!pairs.length) return [];
  const url = new URL('https://api.kraken.com/0/public/Ticker');
  url.searchParams.set('pair', pairs.join(','));
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Kraken respondeu HTTP ${response.status}`);
  const payload = await response.json() as { error?: string[]; result?: Record<string, Record<string, unknown>> };
  if (payload.error?.length) throw new Error(payload.error.join('; '));
  const result = payload.result ?? {};
  return Object.entries(result).flatMap(([key, row]) => {
    const pair = key.toUpperCase();
    const symbol = Object.entries(KRAKEN_PAIRS).find(([, value]) => pair.includes(value.replace('USD', '')))?.[0]
      ?? symbols.find((item) => KRAKEN_PAIRS[item] === pair);
    const close = Array.isArray(row.c) ? numberOrUndefined(row.c[0]) : undefined;
    const open = numberOrUndefined(row.o);
    const volume = Array.isArray(row.v) ? numberOrUndefined(row.v[1]) : undefined;
    if (!symbol || close === undefined) return [];
    const changePercent = open && open > 0 ? ((close - open) / open) * 100 : undefined;
    return [{
      symbol,
      name: symbol === 'BTC' ? 'Bitcoin' : symbol === 'ETH' ? 'Ethereum' : symbol,
      price: close,
      currency: 'USD',
      changePercent,
      volume,
      source: 'Kraken Spot',
      sourceUrl: 'https://support.kraken.com/br/articles/360000919986-public-endpoint-examples-you-can-try-them-directly-in-a-web-browser-',
      status: 'indicative' as const,
      notes: ['Preço do par negociado na exchange Kraken, não média global de todas as exchanges.', 'Dados públicos sem chave; confira os termos de uso antes de redistribuição comercial.'],
    }];
  });
}


async function getCoinGeckoQuotes(symbols:string[]):Promise<Quote[]>{
 const ids=symbols.map(symbol=>COINGECKO_IDS[symbol]).filter(Boolean);
 if(!ids.length)return [];
 const headers:Record<string,string>={Accept:'application/json'};
 if(process.env.COINGECKO_DEMO_API_KEY)headers['x-cg-demo-api-key']=process.env.COINGECKO_DEMO_API_KEY;
 const url=new URL('https://api.coingecko.com/api/v3/coins/markets');
 url.searchParams.set('vs_currency','usd');url.searchParams.set('ids',ids.join(','));
 url.searchParams.set('price_change_percentage','24h');
 const response=await fetch(url,{headers,cache:'no-store',signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('CoinGecko respondeu HTTP '+response.status);
 const rows=await response.json() as Array<{id:string;symbol:string;name:string;current_price:number|null;price_change_percentage_24h:number|null;total_volume:number|null;last_updated:string|null}>;
 return rows.flatMap(row=>{
  const symbol=symbols.find(item=>COINGECKO_IDS[item]===row.id);
  if(!symbol||typeof row.current_price!=='number'||!Number.isFinite(row.current_price))return [];
  return [{symbol,name:row.name,price:row.current_price,currency:'USD',changePercent:typeof row.price_change_percentage_24h==='number'?row.price_change_percentage_24h:undefined,volume:typeof row.total_volume==='number'?row.total_volume:undefined,asOf:row.last_updated??undefined,source:'CoinGecko API',sourceUrl:'https://www.coingecko.com/en/api',status:'indicative' as const,notes:['Preço agregado de mercado em USD; metodologia e cobertura próprias do CoinGecko.','Fallback público sujeito a limites dinâmicos; configure COINGECKO_DEMO_API_KEY para cota gratuita estável.']}];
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
    let results: Quote[];
    if(assetClass==='crypto'){
      let primary:Quote[]=[];
      let primaryError:unknown=null;
      try{primary=await getCryptoQuotes(symbols)}catch(error){primaryError=error}
      const missing=symbols.filter(symbol=>!primary.some(item=>item.symbol===symbol));
      let fallback:Quote[]=[];
      if(missing.length){
        try{fallback=await getCoinGeckoQuotes(missing)}catch(error){if(!primary.length)throw error}
      }
      results=[...primary,...fallback];
      if(!results.length&&primaryError)throw primaryError;
    } else {
      const settled = await Promise.allSettled(symbols.map(async (symbol) => {
        try { return await getBrapiQuote(symbol, assetClass); }
        catch (primaryError) {
          if (assetClass === 'equity' || assetClass === 'fii') {
            try {
              const item = await fetchBrapiPublicQuote(symbol);
              return { symbol: item.symbol, name: item.name, price: item.price, currency: item.currency, changeAbsolute: item.changeAbsolute ?? undefined, changePercent: item.changePercent ?? undefined, volume: item.volume ?? undefined, asOf: item.asOf ?? undefined, source: 'brapi.dev · cotação pública sem chave', sourceUrl: 'https://brapi.dev/docs/acoes/cotacao', status: 'delayed' as const, delayedMinutes: 30, notes: ['Endpoint público sem chave; cobertura e atraso variam por ativo.','Fonte agregadora independente, não feed oficial da B3.'] };
            } catch {
              try {
                const item = await fetchYahooMarketData(symbol, '5d', { noStore: true });
                return { symbol: item.symbol, name: item.name, price: item.price, currency: item.currency, changeAbsolute: item.previousClose === null ? undefined : item.price - item.previousClose, changePercent: item.changePercent ?? undefined, volume: item.volume ?? undefined, asOf: item.asOf ?? undefined, source: 'Yahoo Finance · gráfico público alternativo', sourceUrl: 'https://finance.yahoo.com/', status: 'indicative' as const, notes: ['Fonte pública não oficial, sujeita a mudanças e limites.','Preço indicativo; confirme a referência e a disponibilidade antes de usar.'] };
              } catch { throw new Error(`brapi e Yahoo Finance indisponíveis para ${symbol}; tente novamente mais tarde.`); }
            }
          }
          throw primaryError;
        }
      }));
      results = settled.flatMap((item) => item.status === 'fulfilled' && item.value ? [item.value] : []);
      const failedSymbols = settled.flatMap((item, index) => item.status === 'rejected' ? [symbols[index]] : []);
      if (!results.length && failedSymbols.length) {
        const firstFailure = settled.find((item) => item.status === 'rejected');
        const reason = firstFailure?.status === 'rejected' && firstFailure.reason instanceof Error ? firstFailure.reason.message : 'Falha nos provedores de cotação.';
        throw new Error(reason);
      }
    }
    return NextResponse.json({
      status: results.length ? 'ok' : 'no_data',
      assetClass,
      checkedAt,
      sourcePolicy: 'Dados de terceiros para acompanhamento informativo; não são oferta, recomendação ou cotação executável.',
      results,
      missingSymbols: symbols.filter((symbol) => !results.some((item) => item.symbol === symbol)),
      partial: results.length > 0 && results.length < symbols.length,
    }, { headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate', 'CDN-Cache-Control': 'no-store', 'Vercel-CDN-Cache-Control': 'no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha ao consultar o provedor.';
    return NextResponse.json({
      status: 'provider_unavailable',
      assetClass,
      checkedAt,
      results: [],
      message,
      setup: assetClass === 'crypto' ? 'Kraken é a fonte primária; CoinGecko é fallback agregado e pode aplicar limites públicos. Tente novamente ou configure COINGECKO_DEMO_API_KEY.' : 'A brapi tem cobertura pública limitada; Yahoo Finance é usado como alternativa sem chave. A cobertura pode variar.',
    }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
