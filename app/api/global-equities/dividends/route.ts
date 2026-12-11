import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DividendEvent = { amount?: number; date?: number };
const validSymbol = (value: string) => /^[A-Z0-9.^=-]{1,12}$/.test(value);

const B3_BDRS = new Set(['BIHA39','BBUG39','BAIQ39','BARY39','BIET39','BCIR39','BGNO39','BGRI39']);
export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  if (!validSymbol(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
  try {
    const providerSymbol = B3_BDRS.has(symbol) ? symbol + '.SA' : symbol;
    const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(providerSymbol)}`);
    url.searchParams.set('range', 'max');
    url.searchParams.set('interval', '1mo');
    url.searchParams.set('events', 'div');
    const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error(`Provedor respondeu HTTP ${response.status}`);
    const payload = await response.json() as { chart?: { error?: { description?: string } | null; result?: Array<{ meta?: { currency?: string }; events?: { dividends?: Record<string, DividendEvent> } }> | null } };
    if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Dividendos indisponíveis.');
    const result = payload.chart?.result?.[0];
    const events = Object.values(result?.events?.dividends ?? {}).filter((event) => Number.isFinite(event.amount) && Number.isFinite(event.date)).map((event) => ({ amount: event.amount as number, date: new Date((event.date as number) * 1000).toISOString(), timestamp: event.date as number })).sort((a,b) => a.timestamp - b.timestamp);
    const now = Date.now() / 1000;
    const last12m = events.filter((event) => event.timestamp >= now - 365 * 86400);
    const total12m = last12m.reduce((sum, event) => sum + event.amount, 0);
    const latest = events.at(-1) ?? null;
    const previousYear = events.filter((event) => event.timestamp >= now - 730 * 86400 && event.timestamp < now - 365 * 86400).reduce((sum, event) => sum + event.amount, 0);
    const growth = previousYear > 0 ? ((total12m - previousYear) / previousYear) * 100 : null;
    return NextResponse.json({ symbol, currency: result?.meta?.currency ?? 'USD', events, latest, total12m, payments12m: last12m.length, annualizedPerShare: total12m, dividendGrowth: growth, source: 'Yahoo Finance Chart · eventos históricos', sourceUrl: 'https://finance.yahoo.com/quote/' + encodeURIComponent(providerSymbol), checkedAt: new Date().toISOString(), note: B3_BDRS.has(symbol) ? 'Eventos do BDR negociado na B3 consultados pelo ticker .SA. Valores na moeda informada pelo Yahoo Finance; cobertura pode estar incompleta. Não confundir com distribuições do ETF no exterior.' : 'Histórico de eventos disponibilizado pelo provedor; pode estar incompleto. Não representa garantia de pagamentos futuros. Valores extraordinários podem estar incluídos.' }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : 'Não foi possível consultar dividendos.' }, { status: 502 });
  }
}
