import { NextRequest, NextResponse } from 'next/server';
import { parseB3CashAmount, parseB3EventDate, parsePublicBdrDividendCalendar } from '@/lib/market-data/bdr-proxy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DividendEvent = { amount?: number; date?: number };
const validSymbol = (value: string) => /^[A-Z0-9.^=-]{1,12}$/.test(value);

const B3_BDRS = new Set(['BIHA39','BBUG39','BAIQ39','BARY39','BIET39','BCIR39','BGNO39','BGRI39']);
async function fetchB3BdrCashEvents(symbol: string) {
  const tradingNames = symbol === 'BBUG39' ? ['GX CYBERSECT', symbol] : [symbol];
  for (const tradingName of tradingNames) {
    const params = Buffer.from(JSON.stringify({
      language: 'pt-br', pageNumber: 1, pageSize: 100, tradingName,
    }), 'utf8').toString('base64');
    const endpoint = 'https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetListedCashDividends/' + params;
    try {
      const response = await fetch(endpoint, {
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' },
        cache: 'no-store',
        signal: AbortSignal.timeout(4500),
      });
      if (!response.ok) continue;
      const payload = await response.json() as { results?: Array<Record<string, unknown>> };
      const rows = Array.isArray(payload.results) ? payload.results : [];
      const events = rows.flatMap(row => {
        const rawValue = row.valueCash ?? row.valor ?? row.amount ?? row.cashValue ?? row.value;
        const amount = parseB3CashAmount(rawValue);
        const rawDate = row.lastDatePriorEx ?? row.data_com ?? row.exDate ?? row.ex_date;
        const date = parseB3EventDate(rawDate);
        const identityValues = Object.values(row).map(value => String(value ?? '').trim().toUpperCase());
        const hasExactTicker = identityValues.includes(symbol);
        const hasExactIsin = identityValues.includes('BRBBUGBDR000');
        if (!Number.isFinite(amount) || amount <= 0 || !date) return [];
        if (!hasExactTicker && !hasExactIsin) return [];
        return [{
          amount, date, timestamp: Math.floor(new Date(date + 'T12:00:00Z').getTime()/1000),
          type: String(row.corporateAction ?? row.tipo ?? 'Provento'),
          paymentDate: parseB3EventDate(row.paymentDate ?? row.datePayment ?? row.payment_date),
        }];
      }).sort((a,b)=>a.timestamp-b.timestamp);
      if (events.length) return { events, endpoint };
    } catch {
      // Tenta o próximo identificador público; sem dados, o fluxo segue para Yahoo.
    }
  }
  return null;
}

async function fetchPublicBdrCalendarEvents(symbol: string) {
  if (symbol !== 'BBUG39') return [];
  try {
    const response = await fetch('https://analisediaria.com.br/dividendos/', {
      headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' },
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) return [];
    return parsePublicBdrDividendCalendar(await response.text(), symbol);
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  if (!validSymbol(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
  try {
    const [b3Events, calendarEvents] = await Promise.all([
      B3_BDRS.has(symbol) ? fetchB3BdrCashEvents(symbol) : Promise.resolve(null),
      fetchPublicBdrCalendarEvents(symbol),
    ]);
    if (b3Events || calendarEvents.length) {
      const merged = new Map<string, { amount: number; date: string; timestamp: number; type?: string; paymentDate?: string | null }>();
      for (const event of b3Events?.events ?? []) {
        merged.set(`${event.date}:${event.amount.toFixed(8)}`, {
          amount: event.amount, date: event.date, timestamp: event.timestamp, type: event.type, paymentDate: event.paymentDate,
        });
      }
      for (const event of calendarEvents) {
        const key = `${event.date}:${event.amount.toFixed(8)}`;
        const previous = merged.get(key);
        merged.set(key, { ...previous, ...event });
      }
      const events = [...merged.values()].sort((a,b)=>a.timestamp-b.timestamp).map(event => ({
        amount: event.amount, date: new Date(event.timestamp * 1000).toISOString(), timestamp: event.timestamp, type: event.type, paymentDate: event.paymentDate,
      }));
      const now = Date.now()/1000;
      const last12m = events.filter(event=>event.timestamp>=now-365*86400 && event.timestamp<=now);
      const total12m = last12m.reduce((sum,event)=>sum+event.amount,0);
      const latest = events.filter(event=>event.timestamp<=now).at(-1) ?? null;
      const upcomingEvents = events.filter(event=>event.timestamp>now);
      return NextResponse.json({
        symbol, currency: 'BRL', events, upcomingEvents, latest, total12m, payments12m: last12m.length,
        annualizedPerShare: total12m, dividendGrowth: null,
        source: b3Events && calendarEvents.length ? 'B3 + Análise Diária · agenda de BDRs' : b3Events ? 'B3 · eventos corporativos' : 'Análise Diária · agenda de BDRs',
        sourceUrl: calendarEvents.length ? 'https://analisediaria.com.br/dividendos/' : b3Events?.endpoint ?? 'https://www.b3.com.br/',
        checkedAt: new Date().toISOString(),
        note: 'Histórico confirmado prioriza os eventos da B3. A agenda pública complementar é usada para distribuições futuras declaradas do BBUG39 e identificada como fonte secundária. Eventos com data-com futura aparecem como agendados, mas não entram no total de 12 meses nem no yield antes da data-com. Valores em formato brasileiro são normalizados.'
      }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
    }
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
    const last12m = events.filter((event) => event.timestamp >= now - 365 * 86400 && event.timestamp <= now);
    const total12m = last12m.reduce((sum, event) => sum + event.amount, 0);
    const latest = events.filter((event) => event.timestamp <= now).at(-1) ?? null;
    const upcomingEvents = events.filter((event) => event.timestamp > now);
    const previousYear = events.filter((event) => event.timestamp >= now - 730 * 86400 && event.timestamp < now - 365 * 86400).reduce((sum, event) => sum + event.amount, 0);
    const growth = previousYear > 0 ? ((total12m - previousYear) / previousYear) * 100 : null;
    return NextResponse.json({ symbol, currency: result?.meta?.currency ?? 'USD', events, upcomingEvents, latest, total12m, payments12m: last12m.length, annualizedPerShare: total12m, dividendGrowth: growth, source: 'Yahoo Finance Chart · eventos históricos', sourceUrl: 'https://finance.yahoo.com/quote/' + encodeURIComponent(providerSymbol), checkedAt: new Date().toISOString(), note: B3_BDRS.has(symbol) ? 'Eventos do BDR negociado na B3 consultados pelo ticker .SA. Valores na moeda informada pelo Yahoo Finance; cobertura pode estar incompleta. Não confundir com distribuições do ETF no exterior.' : 'Histórico de eventos disponibilizado pelo provedor; pode estar incompleto. Não representa garantia de pagamentos futuros. Valores extraordinários podem estar incluídos.' }, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
  } catch (error) {
    if (B3_BDRS.has(symbol)) {
      return NextResponse.json({
        symbol, currency: 'BRL', events: [], latest: null, total12m: 0, payments12m: 0,
        annualizedPerShare: 0, dividendGrowth: null, source: 'B3 · consulta pública',
        sourceUrl: symbol === 'BBUG39' ? 'https://borainvestir.b3.com.br/cotacoes/etfs/BBUG39/' : 'https://www.b3.com.br/',
        checkedAt: new Date().toISOString(),
        note: 'As fontes automáticas não disponibilizaram eventos para este BDR nesta consulta. Isso não significa que o ativo nunca tenha pago proventos. Consulte a página oficial da B3; nenhum valor foi estimado.',
      }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
    }
    return NextResponse.json({ message: error instanceof Error ? error.message : 'Não foi possível consultar dividendos.' }, { status: 502 });
  }
}
