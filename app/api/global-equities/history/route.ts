import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PERIODS = new Set(['1d','5d','1mo','6mo','1y','3y','5y','10y','max']);
const INTERVALS = new Set(['1m','5m','15m','30m','60m','1d','1wk','1mo']);
const MAX_RANGE: Record<string, string> = { '1m':'7d','5m':'60d','15m':'60d','30m':'60d','60m':'730d' };
const safe = (n: unknown) => typeof n === 'number' && Number.isFinite(n) ? n : null;

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const period = request.nextUrl.searchParams.get('period') ?? '1y';
  let interval = request.nextUrl.searchParams.get('interval') ?? '1d';
  if (!/^[A-Z0-9.^=-]{1,12}$/.test(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
  if (!PERIODS.has(period) || !INTERVALS.has(interval)) return NextResponse.json({ message: 'Período ou granularidade inválidos.' }, { status: 400 });

  let range = period;
  const intraday = ['1m','5m','15m','30m','60m'].includes(interval);
  if (period === '1d' && !intraday) interval = '1m';
  if (period === '5d' && !intraday) interval = '5m';
  if (period === '1mo' && !intraday) interval = '30m';
  if (period === '6mo' || period === '1y') {
    if (intraday && (interval === '1m' || interval === '5m' || interval === '15m' || interval === '30m')) {
      return NextResponse.json({ message: 'Para seis meses ou um ano, o provedor não mantém todos os candles intradiários. Selecione 1 hora, 1 dia, 1 semana ou 1 mês.' }, { status: 422 });
    }
    if (!intraday) interval = '1d';
  }
  if (['3y','5y','10y','max'].includes(period)) {
    if (intraday) return NextResponse.json({ message: 'Dados intradiários não estão disponíveis para janelas de três anos ou mais. Selecione 1 dia, 1 semana ou 1 mês.' }, { status: 422 });
    if (!['1d','1wk','1mo'].includes(interval)) interval = '1wk';
    if (period === '3y') range = '5y';
    note = 'Séries longas usam candles diários, semanais ou mensais conforme a granularidade selecionada. O histórico máximo depende da cobertura do provedor.';
  }
  const maxDays: Record<string, number> = { '1m': 7, '5m': 60, '15m': 60, '30m': 60, '60m': 730 };
  const requestedDays: Record<string, number> = { '1d': 1, '5d': 5, '1mo': 31, '6mo': 183, '1y': 366, '3y': 1096, '5y': 1826, '10y': 3652, 'max': 3652 };
  if (maxDays[interval] && (requestedDays[period] ?? 3652) > maxDays[interval]!) {
    return NextResponse.json({ message: `A granularidade ${interval} não está disponível para todo o período ${period} no provedor. Escolha um intervalo diário ou maior, ou reduza a janela histórica.` }, { status: 422 });
  }
  const note = period === '1d' || period === '5d' || period === '1mo'
    ? 'Dados intradiários indicativos. O provedor limita a retenção de candles de minuto e hora.'
    : 'Dados históricos indicativos fornecidos por Yahoo Finance Chart; cobertura e atraso variam por ativo.';

  try {
    const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`);
    url.searchParams.set('range', range);
    url.searchParams.set('interval', interval);
    url.searchParams.set('events', 'div,splits');
    const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' }, next: { revalidate: interval.endsWith('m') ? 60 : 900 }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Provedor respondeu HTTP ${response.status}`);
    const payload = await response.json() as { chart?: { error?: { description?: string } | null; result?: Array<{ meta?: { currency?: string; exchangeName?: string; regularMarketPrice?: number; regularMarketTime?: number }; timestamp?: number[]; indicators?: { quote?: Array<{ open?: Array<number|null>; high?: Array<number|null>; low?: Array<number|null>; close?: Array<number|null>; volume?: Array<number|null> }> } }> | null } };
    if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Histórico indisponível.');
    const result = payload.chart?.result?.[0];
    if (!result?.timestamp?.length) return NextResponse.json({ message: 'O provedor não possui histórico para este período e granularidade.' }, { status: 404 });
    const q = result.indicators?.quote?.[0];
    const points = result.timestamp.flatMap((ts, i) => {
      const close = safe(q?.close?.[i]);
      if (close === null) return [];
      return [{ time: new Date(ts * 1000).toISOString(), open: safe(q?.open?.[i]), high: safe(q?.high?.[i]), low: safe(q?.low?.[i]), close, volume: safe(q?.volume?.[i]) }];
    });
    return NextResponse.json({ symbol, period, interval, currency: result.meta?.currency ?? 'USD', exchange: result.meta?.exchangeName ?? null, price: safe(result.meta?.regularMarketPrice), asOf: result.meta?.regularMarketTime ? new Date(result.meta.regularMarketTime * 1000).toISOString() : points.at(-1)?.time ?? null, points, source: 'Yahoo Finance Chart', sourceUrl: 'https://finance.yahoo.com/', note }, { headers: { 'Cache-Control': interval.endsWith('m') ? 'public, s-maxage=60, stale-while-revalidate=120' : 'public, s-maxage=900, stale-while-revalidate=1800' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : 'Não foi possível consultar o histórico.' }, { status: 502 });
  }
}
