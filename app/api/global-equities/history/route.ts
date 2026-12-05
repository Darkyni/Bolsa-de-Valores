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
  let note = 'Dados históricos indicativos fornecidos por Yahoo Finance Chart; cobertura e atraso variam por ativo.';
  if (period === '1d') { range = '1d'; interval = ['1m','5m','15m','30m','60m'].includes(interval) ? interval : '1m'; }
  if (period === '5d') { range = '5d'; interval = ['1m','5m','15m','30m','60m'].includes(interval) ? interval : '5m'; }
  if (period === '1mo') { range = '1mo'; interval = ['1m','5m','15m','30m','60m'].includes(interval) ? interval : '30m'; }
  if (period === '6mo' || period === '1y') { range = period; interval = ['1m','5m','15m','30m','60m'].includes(interval) ? interval : '1d'; }
  if (['3y','5y','10y','max'].includes(period)) {
    range = period === '3y' ? '5y' : period;
    interval = ['1wk','1mo'].includes(interval) ? interval : '1wk';
    note = 'Para séries longas, o provedor disponibiliza granularidade semanal ou mensal; candles intradiários não são fornecidos para toda a janela.';
  }
  const maxRange = MAX_RANGE[interval];
  if (maxRange && ['3y','5y','10y','max'].includes(period)) return NextResponse.json({ message: `O intervalo ${interval} não está disponível para ${period}. Selecione 1d, 5d, 1mo, 6mo ou 1y; séries longas usam 1wk ou 1mo.` }, { status: 422 });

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
