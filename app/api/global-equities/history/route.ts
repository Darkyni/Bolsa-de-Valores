import { NextRequest, NextResponse } from 'next/server';
import { normalizeHistorySeries, type RawHistoryPoint } from '@/lib/market-data/normalize-history';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PERIODS = new Set(['1d','5d','1mo','6mo','1y','3y','5y','10y','max']);
const INTERVALS = new Set(['1m','5m','15m','30m','60m','1d','1wk','1mo']);
const safe = (n: unknown) => typeof n === 'number' && Number.isFinite(n) ? n : null;
const B3_BDRS = new Set(['BIHA39','BBUG39','BAIQ39','BARY39','BIET39','BCIR39','BGNO39','BGRI39']);
type YahooChart = { chart?: { error?: { description?: string } | null; result?: Array<{ meta?: { currency?: string; exchangeName?: string; regularMarketPrice?: number; regularMarketTime?: number }; timestamp?: number[]; indicators?: { quote?: Array<{ open?: Array<number|null>; high?: Array<number|null>; low?: Array<number|null>; close?: Array<number|null>; volume?: Array<number|null> }>; adjclose?: Array<{ adjclose?: Array<number|null> }> } }> | null } };

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const period = request.nextUrl.searchParams.get('period') ?? '1y';
  const interval = request.nextUrl.searchParams.get('interval') ?? '1d';
  if (!/^[A-Z0-9.^=-]{1,12}$/.test(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
  if (!PERIODS.has(period) || !INTERVALS.has(interval)) return NextResponse.json({ message: 'Período ou granularidade inválidos.' }, { status: 400 });
  const intraday = ['1m','5m','15m','30m','60m'].includes(interval);
  if (['3y','5y','10y','max'].includes(period) && intraday) return NextResponse.json({ message: 'Dados intradiários não estão disponíveis para janelas de três anos ou mais. Selecione um intervalo diário ou maior.' }, { status: 422 });
  const maxDays: Record<string, number> = { '1m': 7, '5m': 60, '15m': 60, '30m': 60, '60m': 730 };
  const requestedDays: Record<string, number> = { '1d': 1, '5d': 5, '1mo': 31, '6mo': 183, '1y': 366, '3y': 1096, '5y': 1826, '10y': 3652, 'max': 3652 };
  if (maxDays[interval] && (requestedDays[period] ?? 3652) > maxDays[interval]!) return NextResponse.json({ message: `A granularidade ${interval} não está disponível para todo o período ${period} no provedor. Escolha um intervalo diário ou maior, ou reduza a janela histórica.` }, { status: 422 });
  try {
    // BDRs are B3 instruments: use their own .SA listing, never the US underlying.
    const providerSymbol = B3_BDRS.has(symbol) ? symbol + '.SA' : symbol;
    const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(providerSymbol)}`);
    url.searchParams.set('range', period); url.searchParams.set('interval', interval); url.searchParams.set('events', 'div,splits'); url.searchParams.set('includeAdjustedClose', 'true');
    const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' }, next: { revalidate: intraday ? 60 : 900 }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Provedor respondeu HTTP ${response.status}`);
    const payload = await response.json() as YahooChart;
    if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Histórico indisponível.');
    const result = payload.chart?.result?.[0];
    if (!result?.timestamp?.length) return NextResponse.json({ message: 'O provedor não possui histórico para este período e granularidade.' }, { status: 404 });
    const quote = result.indicators?.quote?.[0]; const adjusted = result.indicators?.adjclose?.[0]?.adjclose ?? [];
    const raw: RawHistoryPoint[] = result.timestamp.map((timestamp,index)=>({ timestamp,open:quote?.open?.[index],high:quote?.high?.[index],low:quote?.low?.[index],close:quote?.close?.[index],adjustedClose:adjusted[index],volume:quote?.volume?.[index] }));
    const points = normalizeHistorySeries(raw);
    if (!points.length) return NextResponse.json({ message: 'O provedor retornou candles sem preços válidos após a validação.' }, { status: 502 });
    const originalCurrency = result.meta?.currency ?? null;
    return NextResponse.json({
      symbol,providerSymbol,period,interval,currency:originalCurrency,exchange:result.meta?.exchangeName??null,
      price:safe(result.meta?.regularMarketPrice),asOf:result.meta?.regularMarketTime?new Date(result.meta.regularMarketTime*1000).toISOString():points.at(-1)?.time??null,
      points,pointCount:points.length,
      quality:{complete:points.filter(p=>p.quality==='complete').length,partial:points.filter(p=>p.quality==='partial').length,duplicateTimestampsRemoved:raw.length-points.length},
      source:'Yahoo Finance Chart',sourceUrl:'https://finance.yahoo.com/',
      note:'Série normalizada de uma única fonte, em moeda nativa do instrumento. Timestamps duplicados e candles inválidos são descartados; lacunas de negociação não são preenchidas. Fechamento ajustado é separado do fechamento bruto. Cotação e histórico são indicativos, sujeitos à cobertura e atraso do provedor.',
    },{headers:{'Cache-Control':intraday?'public, s-maxage=60, stale-while-revalidate=120':'public, s-maxage=900, stale-while-revalidate=1800'}});
  } catch(error) {
    return NextResponse.json({message:error instanceof Error?error.message:'Não foi possível consultar o histórico.'},{status:502});
  }
}
