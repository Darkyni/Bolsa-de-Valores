import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Raw = Record<string, unknown>;
type DividendEvent = {
  type: string;
  value: number;
  currency: string;
  approvalDate: string | null;
  exDate: string | null;
  paymentDate: string | null;
  recordDate: string | null;
  status: 'paid' | 'scheduled' | 'announced' | 'unknown';
  source: string;
};

const text = (...values: unknown[]) => {
  const value = values.find((item) => typeof item === 'string' && item.trim());
  return typeof value === 'string' ? value : null;
};
const numeric = (...values: unknown[]) => {
  const value = values.find((item) => typeof item === 'number' || (typeof item === 'string' && item.trim() !== '' && Number.isFinite(Number(item))));
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    const normalized = value.trim().replace(/[R$\\s]/g, '');
    const parsed = Number(normalized.includes(',') ? normalized.replace(/\\./g, '').replace(',', '.') : normalized);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
};
const date = (...values: unknown[]) => {
  const value = text(...values);
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
};
function findRows(payload: Raw): Raw[] {
  const candidates = [payload.proventos, payload.proventos_recentes, payload.rendimentos, payload.dividendos, payload.events, payload.items, payload.historico];
  for (const candidate of candidates) if (Array.isArray(candidate)) return candidate.filter((row): row is Raw => !!row && typeof row === 'object');
  for (const value of Object.values(payload)) {
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      const nested = findRows(value as Raw);
      if (nested.length) return nested;
    }
  }
  return [];
}
function normalize(row: Raw, assetClass: string): DividendEvent | null {
  const value = numeric(row.valor, row.value, row.valueCash, row.valor_por_acao, row.valor_por_cota, row.valor_por_bdr, row.valor_unitario, row.amount, row.cashValue, row.rawRate, row.rate);
  if (value === null || value <= 0) return null;
  const type = text(row.tipo, row.type, row.corporateAction, row.acao_corporativa, row.eventType) ?? (assetClass === 'fii' ? 'Rendimento' : 'Provento');
  const paymentDate = date(row.data_pagamento, row.paymentDate, row.datePayment, row.payment_date, row.dataPagamento);
  const exDate = date(row.data_ex, row.data_com, row.lastDatePriorEx, row.exDate, row.ex_date, row.dataCom, row.lastDatePrior);
  const approvalDate = date(row.data_aprovacao, row.dateApproval, row.approvalDate, row.approvedOn);
  const recordDate = date(row.data_base, row.recordDate, row.record_date, row.dataRegistro);
  const now = new Date().toISOString().slice(0, 10);
  const status = paymentDate ? (paymentDate < now ? 'paid' : 'scheduled') : exDate && exDate >= now ? 'announced' : 'unknown';
  return { type, value, currency: text(row.moeda, row.currency) ?? 'BRL', approvalDate, exDate, paymentDate, recordDate, status, source: text(row.fonte, row.source) ?? 'Dados B3 · B3/CVM' };
}

async function fetchYahooBdrEvents(symbol: string) {
  const providerSymbol = symbol + '.SA';
  const url = new URL('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(providerSymbol));
  url.searchParams.set('range', 'max');
  url.searchParams.set('interval', '1d');
  url.searchParams.set('events', 'div');
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' },
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Yahoo Finance respondeu HTTP ' + response.status + ' para ' + providerSymbol + '.');
  const payload = await response.json() as {
    chart?: { error?: { description?: string } | null; result?: Array<{
      meta?: { currency?: string };
      events?: { dividends?: Record<string, { amount?: number; date?: number; type?: string }> };
    }> | null };
  };
  if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Yahoo Finance não retornou eventos.');
  const result = payload.chart?.result?.[0];
  const events = Object.values(result?.events?.dividends ?? {})
    .filter(event => typeof event.amount === 'number' && Number.isFinite(event.amount) && event.amount > 0 && typeof event.date === 'number')
    .map(event => ({
      type: 'Dividendo',
      value: event.amount as number,
      currency: result?.meta?.currency ?? 'BRL',
      approvalDate: null,
      exDate: new Date((event.date as number) * 1000).toISOString().slice(0,10),
      paymentDate: null,
      recordDate: null,
      status: 'unknown' as const,
      source: 'Yahoo Finance Chart',
    }))
    .sort((a,b)=>(b.exDate ?? '').localeCompare(a.exDate ?? ''));
  const annualTotals: Record<string,number> = {};
  for (const event of events) {
    const year = (event.exDate ?? '').slice(0,4);
    if (year) annualTotals[year] = (annualTotals[year] ?? 0) + event.value;
  }
  return {
    status: events.length ? 'ok' : 'no_data',
    symbol, assetClass: 'bdr', events, annualTotals,
    dividendYield12m: null, total12mPerUnit: null, lastPayment: events[0] ?? null,
    checkedAt: new Date().toISOString(), source: 'Yahoo Finance Chart',
    sourceUrl: 'https://finance.yahoo.com/quote/' + encodeURIComponent(providerSymbol),
    methodology: 'Eventos históricos associados ao ticker do BDR na B3 (.SA). A fonte não garante cobertura completa nem fornece necessariamente data de pagamento; moeda conforme metadados do provedor.',
    message: events.length ? undefined : 'O provedor não disponibilizou eventos de proventos para este BDR. Nenhum valor foi estimado.',
  };
}

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const assetClass = request.nextUrl.searchParams.get('class') ?? 'equity';
  if (!/^[A-Z0-9]{4,12}$/.test(symbol) || !['equity', 'fii', 'bdr'].includes(assetClass)) {
    return NextResponse.json({ status: 'invalid_request', message: 'Informe um ticker válido de ação, FII ou BDR.', events: [] }, { status: 400 });
  }
  if (assetClass === 'bdr') {
    try {
      const data = await fetchYahooBdrEvents(symbol);
      return NextResponse.json(data, { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=7200' } });
    } catch (error) {
      return NextResponse.json({ status: 'provider_unavailable', symbol, assetClass, events: [], message: error instanceof Error ? error.message : 'Não foi possível consultar proventos do BDR.', source: 'Yahoo Finance Chart', checkedAt: new Date().toISOString() }, { status: 503 });
    }
  }
  const endpoint = assetClass === 'fii'
    ? 'https://dadosb3.com/fiis/' + encodeURIComponent(symbol)
    : 'https://dadosb3.com/empresas/' + encodeURIComponent(symbol) + '/dividendos';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (process.env.DADOS_B3_API_KEY) headers['X-API-Key'] = process.env.DADOS_B3_API_KEY;
  try {
    const response = await fetch(endpoint, { headers, cache: 'no-store', signal: AbortSignal.timeout(12000) });
    if (!response.ok) {
      const message = response.status === 401 || response.status === 403
        ? 'A fonte exige uma chave gratuita de API. Configure DADOS_B3_API_KEY nas variáveis de ambiente da Vercel para ampliar a cobertura.'
        : 'A fonte de proventos está temporariamente indisponível (HTTP ' + response.status + ').';
      return NextResponse.json({ status: 'provider_unavailable', symbol, assetClass, events: [], message, source: 'Dados B3', sourceUrl: 'https://dadosb3.com/api', checkedAt: new Date().toISOString() }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
    }
    const payload = await response.json() as Raw;
    const rows = findRows(payload);
    const suffix = symbol.slice(-1);
    const expectedShareClass = assetClass === 'bdr' || assetClass === 'fii' ? null : symbol.endsWith('11') ? 'UNT' : suffix === '3' ? 'ON' : ['4','5','6','7','8'].includes(suffix) ? 'PN' : null;
    const events = rows.filter((row) => { const shareClass = text(row.tipo_acao, row.typeStock); return !expectedShareClass || !shareClass || (expectedShareClass === 'PN' ? shareClass.toUpperCase().startsWith('PN') : shareClass.toUpperCase().startsWith(expectedShareClass)); }).map((row) => normalize(row, assetClass)).filter((event): event is DividendEvent => event !== null)
      .sort((a, b) => (b.paymentDate ?? b.exDate ?? '').localeCompare(a.paymentDate ?? a.exDate ?? ''));
    const annualTotals: Record<string, number> = {};
    for (const event of events) {
      const year = (event.paymentDate ?? event.exDate ?? '').slice(0, 4);
      if (year) annualTotals[year] = (annualTotals[year] ?? 0) + event.value;
    }
    const summary = payload.dividend_yield_12m && typeof payload.dividend_yield_12m === 'object'
      ? payload.dividend_yield_12m as Raw : payload.dy_12m && typeof payload.dy_12m === 'object' ? payload.dy_12m as Raw : {};
    return NextResponse.json({
      status: events.length ? 'ok' : 'no_data', symbol, assetClass, events,
      annualTotals, dividendYield12m: numeric(summary.valor, summary.dy_12m, payload.dividendYield12m),
      total12mPerUnit: numeric(summary.proventos_12m, summary.rendimento_12m, payload.total12mPerUnit),
      lastPayment: events[0] ?? null, checkedAt: new Date().toISOString(),
      source: 'Dados B3 · B3/CVM', sourceUrl: endpoint,
      methodology: assetClass === 'fii'
        ? 'Histórico de rendimentos em dinheiro da B3. A cobertura pública dos FIIs costuma abranger aproximadamente os últimos 12 meses; portanto, 2025 pode aparecer parcialmente. Amortizações não entram na simulação.'
        : assetClass === 'bdr'
          ? 'Proventos pagos ao BDR em reais, conforme ficha do emissor e dados da B3. Não confundir com distribuições do ETF no exterior: este histórico é por BDR negociado na B3.'
          : 'Histórico de dividendos e JCP por classe de ação, com eventos B3 e avisos divulgados. Valores de JCP são apresentados brutos quando assim informados pela fonte.',
      message: events.length ? undefined : 'A fonte respondeu, mas não retornou eventos reconhecíveis para este ativo. Não há estimativas preenchidas como fatos.',
    }, { headers: { 'Cache-Control': assetClass === 'fii' ? 'public, s-maxage=300, stale-while-revalidate=600' : 'public, s-maxage=300, stale-while-revalidate=600' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Falha ao consultar os proventos.';
    return NextResponse.json({ status: 'provider_unavailable', symbol, assetClass, events: [], message, source: 'Dados B3', sourceUrl: 'https://dadosb3.com/api', checkedAt: new Date().toISOString() }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
