import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DividendEvent = { amount?: number; date?: number };
const validSymbol = (value: string) => /^[A-Z0-9.^=-]{1,12}$/.test(value);

const B3_BDRS = new Set(['BIHA39','BBUG39','BAIQ39','BARY39','BIET39','BCIR39','BGNO39','BGRI39']);
async function fetchB3BdrCashEvents(symbol: string) {
  const tradingNames = [symbol, 'GX CYBERSECT', 'GLOBAL X CYBERSECURITY ETF', 'GLOBALXCYBERSECURITYETF'];
  for (const tradingName of tradingNames) {
    const params = Buffer.from(JSON.stringify({
      language: 'pt-br', pageNumber: 1, pageSize: 100, tradingName,
    }), 'utf8').toString('base64');
    const endpoint = 'https://sistemaswebb3-listados.b3.com.br/listedCompaniesProxy/CompanyCall/GetListedCashDividends/' + params;
    try {
      const response = await fetch(endpoint, {
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' },
        cache: 'no-store',
        signal: AbortSignal.timeout(7000),
      });
      if (!response.ok) continue;
      const payload = await response.json() as { results?: Array<Record<string, unknown>> };
      const rows = Array.isArray(payload.results) ? payload.results : [];
      const events = rows.flatMap(row => {
        const rawValue = row.valueCash ?? row.valor ?? row.amount;
        const amount = typeof rawValue === 'number' ? rawValue : typeof rawValue === 'string' ? Number(rawValue.replace(',', '.')) : NaN;
        const rawDate = row.lastDatePriorEx ?? row.data_com;
        const date = typeof rawDate === 'string' ? rawDate.slice(0,10) : null;
        const rowSymbol = String(row.symbol ?? row.ticker ?? row.tradingCode ?? row.code ?? row.tickerCode ?? '').toUpperCase();
        const isin = String(row.isin ?? row.isinCode ?? '').toUpperCase();
        if (!Number.isFinite(amount) || amount <= 0 || !date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
        if (rowSymbol !== symbol && isin !== 'BRBBUGBDR000') return [];
        return [{
          amount, date, timestamp: Math.floor(new Date(date + 'T12:00:00Z').getTime()/1000),
          type: String(row.corporateAction ?? row.tipo ?? 'Provento'),
          paymentDate: parseB3Date(row.paymentDate ?? row.datePayment ?? row.payment_date),
        }];
      }).sort((a,b)=>a.timestamp-b.timestamp);
      if (events.length) return { events, endpoint };
    } catch {
      // Tenta o próximo identificador público; sem dados, o fluxo segue para Yahoo.
    }
  }
  return null;
}

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  if (!validSymbol(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
  try {
    const b3Events = B3_BDRS.has(symbol) ? await fetchB3BdrCashEvents(symbol) : null;
    if (b3Events) {
      const events = b3Events.events.map(event => ({ amount: event.amount, date: new Date(event.timestamp * 1000).toISOString(), timestamp: event.timestamp }));
      const now = Date.now()/1000;
      const last12m = events.filter(event=>event.timestamp>=now-365*86400 && event.timestamp<=now);
      const total12m = last12m.reduce((sum,event)=>sum+event.amount,0);
      const latest = events.filter(event=>event.timestamp<=now).at(-1) ?? null;
      const upcomingEvents = events.filter(event=>event.timestamp>now);
      return NextResponse.json({
        symbol, currency: 'BRL', events, upcomingEvents, latest, total12m, payments12m: last12m.length,
        annualizedPerShare: total12m, dividendGrowth: null, source: 'B3 · eventos corporativos',
        sourceUrl: b3Events.endpoint, checkedAt: new Date().toISOString(),
        note: 'Proventos consultados na fonte pública da B3. A data apresentada é a data-com quando fornecida; pagamento só é exibido quando a B3 o informa.',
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
