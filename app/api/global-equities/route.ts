import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UNIVERSE = [
  { symbol: 'NVDA', name: 'NVIDIA', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'MSFT', name: 'Microsoft', sector: 'Software e nuvem', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'AAPL', name: 'Apple', sector: 'Tecnologia e consumo', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'AMZN', name: 'Amazon', sector: 'Comércio e nuvem', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'GOOGL', name: 'Alphabet', sector: 'Internet e publicidade', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'META', name: 'Meta Platforms', sector: 'Internet e publicidade', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'TSLA', name: 'Tesla', sector: 'Automóveis e energia', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'AVGO', name: 'Broadcom', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'INTC', name: 'Intel', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'PLTR', name: 'Palantir Technologies', sector: 'Software e IA', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'MU', name: 'Micron Technology', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'QCOM', name: 'Qualcomm', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'TSM', name: 'Taiwan Semiconductor ADR', sector: 'Semicondutores', exchange: 'NYSE', country: 'Taiwan · ADR nos EUA', currency: 'USD' },
];

const RANGES = new Set(['1mo', '3mo', '6mo', '1y', '5y', 'max']);
const safeNumber = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;

async function quote(symbol: string, range: string) {
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`);
  url.searchParams.set('range', range);
  url.searchParams.set('interval', range === '1mo' ? '1d' : range === '3mo' || range === '6mo' ? '1d' : '1wk');
  const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' }, cache: 'no-store', signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error(`Provedor respondeu HTTP ${response.status}`);
  const payload = await response.json() as { chart?: { error?: { description?: string } | null; result?: Array<{ meta?: Record<string, unknown>; timestamp?: number[]; indicators?: { quote?: Array<{ close?: Array<number | null>; volume?: Array<number | null> }> } }> | null } };
  if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Ativo indisponível no provedor.');
  const result = payload.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta) throw new Error('O provedor não retornou dados para este ticker.');
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  const volumes = result?.indicators?.quote?.[0]?.volume ?? [];
  const timestamps = result?.timestamp ?? [];
  const points = timestamps.flatMap((timestamp, index) => {
    const close = safeNumber(closes[index]);
    return close === null || close <= 0 ? [] : [{ date: new Date(timestamp * 1000).toISOString(), close, volume: safeNumber(volumes[index]) }];
  });
  const price = safeNumber(meta.regularMarketPrice) ?? points.at(-1)?.close ?? null;
  if (price === null) throw new Error('Cotação indisponível para este ativo.');
  const previousClose = safeNumber(meta.chartPreviousClose) ?? safeNumber(meta.previousClose);
  const change = previousClose && previousClose > 0 ? ((price - previousClose) / previousClose) * 100 : null;
  return {
    symbol, name: String(meta.longName ?? meta.shortName ?? symbol), price,
    currency: String(meta.currency ?? 'USD'), exchange: String(meta.fullExchangeName ?? meta.exchangeName ?? '—'),
    marketState: String(meta.marketState ?? 'UNKNOWN'), asOf: typeof meta.regularMarketTime === 'number' ? new Date(meta.regularMarketTime * 1000).toISOString() : points.at(-1)?.date ?? null,
    previousClose, changePercent: change, dayHigh: safeNumber(meta.regularMarketDayHigh), dayLow: safeNumber(meta.regularMarketDayLow),
    volume: safeNumber(meta.regularMarketVolume), fiftyTwoWeekHigh: safeNumber(meta.fiftyTwoWeekHigh), fiftyTwoWeekLow: safeNumber(meta.fiftyTwoWeekLow),
    points, source: 'Yahoo Finance Chart', sourceUrl: 'https://finance.yahoo.com/', quality: 'indicative',
    note: 'Cotação de referência de provedor externo. Pode ter atraso, restrições de cobertura ou indisponibilidade; não é preço executável.',
  };
}

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const search = (request.nextUrl.searchParams.get('search') ?? '').trim().slice(0, 60).toLocaleLowerCase('pt-BR');
  const rangeParam = request.nextUrl.searchParams.get('range') ?? '3mo';
  const range = RANGES.has(rangeParam) ? rangeParam : '3mo';
  if (symbol) {
    if (!/^[A-Z0-9.^=-]{1,12}$/.test(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
    try {
      const data = await quote(symbol, range);
      return NextResponse.json({ status: 'ok', data, checkedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      return NextResponse.json({ status: 'unavailable', message: error instanceof Error ? error.message : 'Fonte indisponível.', checkedAt: new Date().toISOString() }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  const assets = UNIVERSE.filter((asset) => !search || [asset.symbol, asset.name, asset.sector, asset.country].some((value) => value.toLocaleLowerCase('pt-BR').includes(search)));
  return NextResponse.json({ status: 'ok', assets, count: assets.length, coverage: 'Universo inicial acompanhado: 14 empresas listadas nos Estados Unidos, incluindo ADR da TSMC.', source: 'Catálogo curado Krypton', checkedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
}
