export type BrapiPublicQuote = {
  symbol: string;
  name: string;
  price: number;
  currency: string;
  changeAbsolute: number | null;
  changePercent: number | null;
  volume: number | null;
  asOf: string | null;
};

export async function fetchBrapiPublicQuote(symbol: string): Promise<BrapiPublicQuote> {
  const url = `https://brapi.dev/api/quote/${encodeURIComponent(symbol.toUpperCase())}`;
  const response = await fetch(url, { headers: { Accept: 'application/json' }, next: { revalidate: 120 }, signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw new Error(`brapi pública respondeu HTTP ${response.status}`);
  const payload = await response.json() as { results?: Array<Record<string, unknown>> };
  const row = payload.results?.[0];
  if (!row) throw new Error(`brapi não retornou cotação pública para ${symbol}`);
  const price = row.regularMarketPrice ?? row.price ?? row.close;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) throw new Error(`brapi não retornou preço válido para ${symbol}`);
  const numberOrNull = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null;
  const marketTime = row.regularMarketTime;
  return {
    symbol: String(row.symbol ?? symbol).toUpperCase(),
    name: String(row.longName ?? row.shortName ?? row.name ?? symbol),
    price,
    currency: typeof row.currency === 'string' ? row.currency.toUpperCase() : 'BRL',
    changeAbsolute: numberOrNull(row.regularMarketChange ?? row.change),
    changePercent: numberOrNull(row.regularMarketChangePercent ?? row.changePercent),
    volume: numberOrNull(row.regularMarketVolume ?? row.volume),
    asOf: typeof marketTime === 'number' ? new Date(marketTime * 1000).toISOString() : typeof marketTime === 'string' ? marketTime : null,
  };
}
