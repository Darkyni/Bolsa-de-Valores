import { NextRequest, NextResponse } from 'next/server';
import { normalizeHistorySeries, type RawHistoryPoint } from '@/lib/market-data/normalize-history';
import { normalizeProviderCurrency, scaleProviderPrice } from '@/lib/market-data/currency-units';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PERIODS = new Set(['1d','5d','1mo','6mo','1y','3y','5y','10y','max']);
const INTERVALS = new Set(['1m','5m','15m','30m','60m','1d','1wk','1mo']);
const safe = (n: unknown) => typeof n === 'number' && Number.isFinite(n) ? n : null;
const B3_BDRS = new Set(['BIHA39','BBUG39','BAIQ39','BARY39','BIET39','BCIR39','BGNO39','BGRI39']);
type YahooChart = { chart?: { error?: { description?: string } | null; result?: Array<{ meta?: { currency?: string; exchangeName?: string; exchangeTimezoneName?: string; regularMarketPrice?: number; regularMarketTime?: number }; timestamp?: number[]; indicators?: { quote?: Array<{ open?: Array<number|null>; high?: Array<number|null>; low?: Array<number|null>; close?: Array<number|null>; volume?: Array<number|null> }>; adjclose?: Array<{ adjclose?: Array<number|null> }> } }> | null } };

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
    const uniqueTimestampCount = new Set(raw.filter((point) => Number.isSafeInteger(point.timestamp) && point.timestamp > 0).map((point) => point.timestamp)).size;
    if (!points.length) return NextResponse.json({ message: 'O provedor retornou candles sem preços válidos após a validação.' }, { status: 502 });
    const currencyUnit = normalizeProviderCurrency(result.meta?.currency);
    const originalCurrency = currencyUnit.currency;
    const normalizedPoints = points.map((point) => ({
      ...point,
      open: scaleProviderPrice(point.open, currencyUnit.priceScale),
      high: scaleProviderPrice(point.high, currencyUnit.priceScale),
      low: scaleProviderPrice(point.low, currencyUnit.priceScale),
      close: scaleProviderPrice(point.close, currencyUnit.priceScale)!,
      adjustedClose: scaleProviderPrice(point.adjustedClose, currencyUnit.priceScale),
    }));
    const timezone = result.meta?.exchangeTimezoneName ?? 'UTC';
    const marketDate = (timestamp: number) => {
      try { return new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(timestamp * 1000)); }
      catch { return new Date(timestamp * 1000).toISOString().slice(0, 10); }
    };
    let fxNote = originalCurrency === 'BRL' ? 'Ativo negociado em BRL; nenhuma conversão cambial aplicada.' : 'Conversão histórica para BRL não disponível para esta série; os valores permanecem na moeda original.';
    if (currencyUnit.unit === 'pence') fxNote = 'Cotação original em pence normalizada para GBP antes da conversão cambial.';
    let fxSource: string | null = null;
    const pointsWithFx = normalizedPoints.map((point) => ({ ...point, assetId: symbol, ticker: symbol, currency: originalCurrency, source: 'Yahoo Finance Chart', interval, closeBRL: originalCurrency === 'BRL' ? point.close : null as number | null, fxDate: originalCurrency === 'BRL' ? marketDate(point.timestamp) : null as string | null, fxRate: originalCurrency === 'BRL' ? 1 : null as number | null }));
    if (originalCurrency && originalCurrency !== 'BRL') {
      try {
        const dates = points.map((point) => marketDate(point.timestamp));
        const first = new Date(dates[0] + 'T00:00:00Z');
        first.setUTCDate(first.getUTCDate() - 7);
        const from = first.toISOString().slice(0, 10);
        const to = dates.at(-1)!;
        const fxUrl = new URL('https://api.frankfurter.dev/v2/rates');
        fxUrl.searchParams.set('base', originalCurrency);
        fxUrl.searchParams.set('quotes', 'BRL');
        fxUrl.searchParams.set('from', from);
        fxUrl.searchParams.set('to', to);
        const fxResponse = await fetch(fxUrl, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(10000), headers: { Accept: 'application/json' } });
        if (fxResponse.ok) {
          const rows = await fxResponse.json() as Array<{ date: string; base: string; quote: string; rate: number }>;
          const rates = rows.filter((row) => row.base === originalCurrency && row.quote === 'BRL' && Number.isFinite(row.rate) && row.rate > 0).sort((a, b) => a.date.localeCompare(b.date));
          if (rates.length) {
            let cursor = 0;
            let latest: typeof rates[number] | null = null;
            for (let index = 0; index < pointsWithFx.length; index++) {
              const date = dates[index];
              while (cursor < rates.length && rates[cursor].date <= date) latest = rates[cursor++];
              if (latest) {
                pointsWithFx[index].fxRate = latest.rate;
                pointsWithFx[index].fxDate = latest.date;
                pointsWithFx[index].closeBRL = pointsWithFx[index].close * latest.rate;
              }
            }
            if (pointsWithFx.every((point) => point.closeBRL !== null)) {
              fxSource = 'Frankfurter · taxas históricas de referência';
              fxNote = (currencyUnit.unit === 'pence' ? 'Cotação original em pence normalizada para GBP. ' : '') + 'Valores convertidos para BRL com a taxa de referência histórica disponível na data de negociação (ou último dia útil anterior). Fonte: Frankfurter; não representa câmbio executável.';
            }
          }
        }
      } catch { /* keep original currency; never substitute today's FX for historical rates */ }
    }
    const completeBrl = pointsWithFx.every((point) => point.closeBRL !== null);
    return NextResponse.json({
      symbol,providerSymbol,period,interval,currency:originalCurrency,displayCurrency:completeBrl?'BRL':originalCurrency,exchange:result.meta?.exchangeName??null,
      providerCurrency:currencyUnit.providerCurrency,priceUnit:currencyUnit.unit,
      price:scaleProviderPrice(safe(result.meta?.regularMarketPrice),currencyUnit.priceScale),asOf:result.meta?.regularMarketTime?new Date(result.meta.regularMarketTime*1000).toISOString():points.at(-1)?.time??null,
      points:pointsWithFx,pointCount:pointsWithFx.length,fxSource,fxNote,
      quality:{complete:points.filter(p=>p.quality==='complete').length,partial:points.filter(p=>p.quality==='partial').length,duplicateTimestampsRemoved:raw.length-uniqueTimestampCount,invalidObservationsRemoved:uniqueTimestampCount-points.length},
      source:'Yahoo Finance Chart',sourceUrl:'https://finance.yahoo.com/',
      note:'Série normalizada de uma única fonte. Timestamps duplicados e candles inválidos são descartados; lacunas de negociação não são preenchidas. Fechamento ajustado é separado do fechamento bruto. A conversão histórica para BRL usa taxa de referência por data quando disponível; caso contrário, os valores permanecem na moeda nativa. Cotação e histórico são indicativos, sujeitos à cobertura e atraso do provedor.',
    },{headers:{'Cache-Control':intraday?'public, s-maxage=60, stale-while-revalidate=120':'public, s-maxage=900, stale-while-revalidate=1800'}});
  } catch(error) {
    return NextResponse.json({message:error instanceof Error?error.message:'Não foi possível consultar o histórico.'},{status:502});
  }
}
