export type CapitalAsset = {
  symbol: string;
  name: string;
  close: number | null;
  changePercent: number | null;
  changeAbsolute: number | null;
  volume: number | null;
  marketCap: number | null;
  sector: string | null;
  dividendYield: number | null;
  priceToBook: number | null;
  asOf: string | null;
};

const finite = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;
const pick = (row: Record<string, unknown>, ...keys: string[]) => {
  for (const key of keys) if (row[key] !== undefined && row[key] !== null) return row[key];
  return null;
};
export function normalizeCapitalAsset(value: unknown): CapitalAsset | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const symbol = String(pick(row, 'ticker', 'symbol', 'codigo', 'codigo_negociacao') ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9]{4,7}$/.test(symbol)) return null;
  const variations = row.variacoes && typeof row.variacoes === 'object' ? row.variacoes as Record<string, unknown> : {};
  const indicators = row.indicadores && typeof row.indicadores === 'object' ? row.indicadores as Record<string, unknown> : {};
  return {
    symbol,
    name: String(pick(row, 'empresa', 'nome', 'name', 'denominacao') ?? symbol),
    close: finite(pick(row, 'preco', 'preco_fechamento', 'close', 'price')),
    changePercent: finite(pick(variations, 'dia') ?? pick(row, 'variacao', 'changePercent', 'change')),
    changeAbsolute: finite(pick(row, 'variacao_absoluta', 'change_abs')),
    volume: finite(pick(row, 'volume', 'volume_financeiro', 'volume_negociado')),
    marketCap: finite(pick(row, 'valor_mercado', 'market_cap', 'marketCap')),
    sector: typeof pick(row, 'setor', 'sector') === 'string' ? String(pick(row, 'setor', 'sector')) : null,
    dividendYield: finite(pick(indicators, 'dy12m', 'dividend_yield', 'dy')),
    priceToBook: finite(pick(indicators, 'pvp', 'price_to_book')),
    asOf: typeof pick(row, 'data', 'data_referencia', 'asOf') === 'string' ? String(pick(row, 'data', 'data_referencia', 'asOf')) : null,
  };
}
export async function fetchCapitalList(kind: 'acoes' | 'fiis', limit = 200): Promise<{ assets: CapitalAsset[]; source: string; asOf: string | null }> {
  const url = new URL('https://capitalagora.com.br/api/' + kind);
  url.searchParams.set('limite', String(Math.max(1, Math.min(200, limit))));
  const response = await fetch(url, { headers: { Accept: 'application/json' }, next: { revalidate: 300 }, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Capital Agora respondeu HTTP ' + response.status);
  const payload = await response.json() as unknown;
  const rows = Array.isArray(payload) ? payload : payload && typeof payload === 'object'
    ? (() => { const p = payload as Record<string, unknown>; return [p.results, p.ativos, p.acoes, p.fiis, p.data].find(Array.isArray) as unknown[] | undefined ?? []; })()
    : [];
  const assets = rows.flatMap((row) => { const normalized = normalizeCapitalAsset(row); return normalized ? [normalized] : []; });
  return { assets, source: 'Capital Agora (fechamento diário)', asOf: assets.find((a) => a.asOf)?.asOf ?? null };
}
export async function fetchCapitalQuote(symbol: string): Promise<CapitalAsset> {
  const response = await fetch('https://capitalagora.com.br/api/ativo/' + encodeURIComponent(symbol), {
    headers: { Accept: 'application/json' }, next: { revalidate: 300 }, signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) throw new Error('Capital Agora respondeu HTTP ' + response.status);
  const payload = await response.json() as unknown;
  const normalized = normalizeCapitalAsset(payload);
  if (!normalized?.close || normalized.close <= 0) throw new Error('Capital Agora não retornou um fechamento válido para ' + symbol);
  return normalized;
}
