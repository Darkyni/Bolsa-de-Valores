export type YahooPoint = { date: string; close: number; volume: number | null };

export type YahooMarketData = {
  symbol: string;
  name: string;
  price: number;
  previousClose: number | null;
  changePercent: number | null;
  volume: number | null;
  currency: string;
  asOf: string | null;
  points: YahooPoint[];
};

type YahooPayload = {
  chart?: {
    error?: { description?: string } | null;
    result?: Array<{
      meta?: Record<string, unknown>;
      timestamp?: number[];
      indicators?: {
        quote?: Array<{ close?: Array<number | null>; volume?: Array<number | null> }>;
        adjclose?: Array<{ adjclose?: Array<number | null> }>;
      };
    }> | null;
  };
};

export function normalizeYahooChart(payload: YahooPayload, requestedSymbol: string): YahooMarketData | null {
  const result = payload.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta) return null;
  const quote = result?.indicators?.quote?.[0];
  const timestamps = result?.timestamp ?? [];
  const closes = quote?.close ?? [];
  const volumes = quote?.volume ?? [];
  const points = timestamps.flatMap((timestamp, index) => {
    const close = closes[index];
    if (!Number.isFinite(timestamp) || typeof close !== 'number' || !Number.isFinite(close) || close <= 0) return [];
    return [{ date: new Date(timestamp * 1000).toISOString().slice(0, 10), close, volume: typeof volumes[index] === 'number' && Number.isFinite(volumes[index]) ? volumes[index] as number : null }];
  });
  const priceCandidate = meta.regularMarketPrice;
  const price = typeof priceCandidate === 'number' && Number.isFinite(priceCandidate) && priceCandidate > 0
    ? priceCandidate
    : points.at(-1)?.close;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return null;
  const previous = meta.chartPreviousClose ?? meta.previousClose;
  const previousClose = typeof previous === 'number' && Number.isFinite(previous) && previous > 0 ? previous : null;
  const changePercent = previousClose ? ((price - previousClose) / previousClose) * 100 : null;
  const marketTime = typeof meta.regularMarketTime === 'number' ? meta.regularMarketTime : timestamps.at(-1);
  return {
    symbol: String(meta.symbol ?? requestedSymbol).replace(/\.SA$/i, '').toUpperCase(),
    name: String(meta.longName ?? meta.shortName ?? requestedSymbol.replace(/\.SA$/i, '')),
    price,
    previousClose,
    changePercent,
    volume: points.at(-1)?.volume ?? (typeof meta.regularMarketVolume === 'number' ? meta.regularMarketVolume : null),
    currency: typeof meta.currency === 'string' ? meta.currency : 'BRL',
    asOf: typeof marketTime === 'number' ? new Date(marketTime * 1000).toISOString() : null,
    points,
  };
}

export async function fetchYahooMarketData(symbol: string, range: '1d' | '5d' | '1mo' | '3mo' = '5d', options: { noStore?: boolean } = {}): Promise<YahooMarketData> {
  const yahooSymbol = symbol.toUpperCase().endsWith('.SA') ? symbol.toUpperCase() : `${symbol.toUpperCase()}.SA`;
  let lastError: unknown;
  for (const host of ['query1.finance.yahoo.com', 'query2.finance.yahoo.com']) {
    try {
      const url = new URL(`https://${host}/v8/finance/chart/${encodeURIComponent(yahooSymbol)}`);
      url.searchParams.set('range', range);
      url.searchParams.set('interval', '1d');
      const response = await fetch(url, { headers: { Accept: 'application/json' }, ...(options.noStore ? { cache: 'no-store' as const } : { next: { revalidate: range === '1d' ? 60 : 900 } }), signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`Yahoo Finance respondeu HTTP ${response.status}`);
      const payload = await response.json() as YahooPayload;
      if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Yahoo Finance não encontrou o ativo.');
      const normalized = normalizeYahooChart(payload, yahooSymbol);
      if (!normalized) throw new Error(`Yahoo Finance não retornou cotação válida para ${symbol}.`);
      return normalized;
    } catch (error) { lastError = error; }
  }
  throw lastError instanceof Error ? lastError : new Error('Fonte alternativa indisponível.');
}
