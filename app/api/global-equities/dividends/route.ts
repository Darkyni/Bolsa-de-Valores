import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DividendEvent = { amount?: number; date?: number };
const validSymbol = (value: string) => /^[A-Z0-9.^=-]{1,12}$/.test(value);

const B3_BDRS = new Set(['BIHA39','BBUG39','BAIQ39','BARY39','BIET39','BCIR39','BGNO39','BGRI39']);
const asNumber = (...values: unknown[]): number | null => {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) {
      const normalized = value.trim().replace(/[R$\\s]/g,'');
      const parsed = Number(normalized.includes(',') ? normalized.replace(/\\./g,'').replace(',','.') : normalized);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
};
const asDate = (...values: unknown[]): string | null => {
  for (const value of values) {
    if (typeof value === 'number' && Number.isFinite(value)) return new Date(value > 1e12 ? value : value * 1000).toISOString();
    if (typeof value === 'string' && value.trim()) {
      if (/^\\d{4}-\\d{2}-\\d{2}/.test(value)) return new Date(value.slice(0,10)+'T12:00:00Z').toISOString();
      const parsed = Date.parse(value);
      if (Number.isFinite(parsed)) return new Date(parsed).toISOString();
    }
  }
  return null;
};
async function fetchBdrDistributions(symbol: string) {
  const headers: Record<string,string> = { Accept: 'application/json' };
  if (process.env.DADOS_B3_API_KEY) headers['X-API-Key'] = process.env.DADOS_B3_API_KEY;
  const endpoint = 'https://dadosb3.com/bdrs/' + encodeURIComponent(symbol);
  const response = await fetch(endpoint, { headers, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (!response.ok) {
    const message = response.status === 401 || response.status === 403
      ? 'A consulta de proventos deste BDR exige DADOS_B3_API_KEY. Gere a chave gratuita do Dados B3 (200 consultas/dia) e configure-a nas variáveis de ambiente da Vercel.'
      : 'Dados B3 respondeu HTTP ' + response.status + ' ao consultar proventos do BDR.';
    throw new Error(message);
  }
  const payload = await response.json() as Record<string, unknown>;
  const candidates = [payload.proventos, payload.proventos_recentes, payload.distribuicoes, payload.dividendos, payload.events];
  const rows = candidates.find(Array.isArray) as Array<Record<string,unknown>> | undefined;
  const events = (rows ?? []).flatMap(row => {
    const amount = asNumber(row.valor_por_bdr, row.valor, row.amount, row.value, row.valor_unitario);
    const date = asDate(row.data_pagamento, row.paymentDate, row.data, row.data_com, row.exDate, row.date);
    if (amount === null || amount <= 0 || !date) return [];
    return [{ amount, date, timestamp: Math.floor(new Date(date).getTime()/1000) }];
  }).sort((a,b)=>a.timestamp-b.timestamp);
  const now = Date.now()/1000;
  const last12m = events.filter(event=>event.timestamp>=now-365*86400);
  const total12m = last12m.reduce((sum,event)=>sum+event.amount,0);
  return {
    symbol, currency: 'BRL', events, latest: events.at(-1) ?? null, total12m,
    payments12m: last12m.length, annualizedPerShare: total12m, dividendGrowth: null,
    source: 'Dados B3 · B3/COTAHIST', sourceUrl: endpoint, checkedAt: new Date().toISOString(),
    note: 'Proventos pagos por BDR em reais, conforme a ficha do emissor e os dados da B3. A cobertura depende dos eventos publicados para o programa; não representa garantia de pagamentos futuros.',
  };
}

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  if (!validSymbol(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
  try {
    if (B3_BDRS.has(symbol)) return NextResponse.json(await fetchBdrDistributions(symbol), { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
    const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}`);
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
    return NextResponse.json({ symbol, currency: result?.meta?.currency ?? 'USD', events, latest, total12m, payments12m: last12m.length, annualizedPerShare: total12m, dividendGrowth: growth, source: 'Yahoo Finance Chart · eventos históricos', sourceUrl: 'https://finance.yahoo.com/', checkedAt: new Date().toISOString(), note: 'Histórico de eventos disponibilizado pelo provedor; pode estar incompleto. Não representa garantia de pagamentos futuros. Valores extraordinários podem estar incluídos.' }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : 'Não foi possível consultar dividendos.' }, { status: 502 });
  }
}
