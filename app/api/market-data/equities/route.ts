import { NextRequest, NextResponse } from 'next/server';
import { fetchYahooMarketData } from '@/lib/market-data/yahoo-chart';
import { fetchBrapiPublicQuote } from '@/lib/market-data/brapi-public';

export const runtime = 'nodejs';
export const revalidate = 900;

const SORT_FIELDS = new Set(['name', 'close', 'change', 'change_abs', 'volume', 'market_cap_basic']);
const EQUITY_UNIVERSE = [
  ['PETR4','Petrobras PN'],['PETR3','Petrobras ON'],['VALE3','Vale'],['ITUB4','Itaú Unibanco'],['BBDC4','Bradesco PN'],
  ['BBAS3','Banco do Brasil'],['BPAC11','BTG Pactual'],['SANB11','Santander Brasil'],['ABEV3','Ambev'],['WEGE3','WEG'],
  ['B3SA3','B3'],['ELET3','Eletrobras ON'],['ELET6','Eletrobras PNB'],['EQTL3','Equatorial Energia'],['CPLE6','Copel PNB'],
  ['PRIO3','PRIO'],['RENT3','Localiza'],['RADL3','Raia Drogasil'],['SUZB3','Suzano'],['JBSS3','JBS'],
  ['GGBR4','Gerdau PN'],['CSNA3','CSN'],['USIM5','Usiminas PNA'],['EMBR3','Embraer'],['VIVT3','Telefônica Brasil'],
  ['TIMS3','TIM'],['MGLU3','Magazine Luiza'],['LREN3','Lojas Renner'],['RAIL3','Rumo'],['CCRO3','Motiva'],
  ['UGPA3','Ultrapar'],['HAPV3','Hapvida'],['HYPE3','Hypera'],['CMIG4','Cemig'],['CPFE3','CPFL Energia'],
  ['ENEV3','Eneva'],['TOTS3','Totvs'],['CASH3','Méliuz'],['CYRE3','Cyrela'],['MRVE3','MRV'],
  ['ASAI3','Assaí'],['PCAR3','Grupo Pão de Açúcar'],['BRFS3','BRF'],['BEEF3','Minerva'],['MULT3','Multiplan'],
  ['IGTI11','Iguatemi'],['FLRY3','Fleury'],['COGN3','Cogna'],['YDUQ3','Yduqs'],['CVCB3','CVC'],
].map(([symbol, name]) => ({ symbol, name }));

async function fallbackCatalog(search: string, limit: number) {
  const filtered = EQUITY_UNIVERSE.filter((item) => !search || item.symbol.includes(search) || item.name.toLocaleUpperCase('pt-BR').includes(search)).slice(0, Math.min(limit, 100));
  const output: Array<{ symbol: string; name: string; close: number | null; changePercent: number | null; changeAbsolute: number | null; volume: number | null; marketCap: number | null; sector: string | null; subsector: string | null; subType: string | null; logo: string | null }> = new Array(filtered.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(8, filtered.length) }, async () => {
    while (cursor < filtered.length) {
      const index = cursor++;
      const item = filtered[index];
      try {
        const quote = await fetchYahooMarketData(item.symbol, '5d');
        output[index] = { symbol: item.symbol, name: item.name, close: quote.price, changePercent: quote.changePercent, changeAbsolute: quote.previousClose === null ? null : quote.price - quote.previousClose, volume: quote.volume, marketCap: null, sector: null, subsector: null, subType: null, logo: null };
      } catch {
        output[index] = { symbol: item.symbol, name: item.name, close: null, changePercent: null, changeAbsolute: null, volume: null, marketCap: null, sector: null, subsector: null, subType: null, logo: null };
      }
    }
  });
  await Promise.all(workers);
  return output;
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const search = (params.get('search') ?? '').trim().slice(0, 80).toLocaleUpperCase('pt-BR');
  const sector = (params.get('sector') ?? '').trim().slice(0, 100);
  const sortBy = params.get('sortBy') ?? 'volume';
  const sortOrder = params.get('sortOrder') === 'asc' ? 'asc' : 'desc';
  const limit = Math.min(2000, Math.max(1, Number(params.get('limit')) || 2000));
  if (!SORT_FIELDS.has(sortBy)) return NextResponse.json({ status: 'invalid_request', message: 'Ordenação inválida.' }, { status: 400 });

  const url = new URL('https://brapi.dev/api/quote/list');
  url.searchParams.set('type', 'stock'); url.searchParams.set('limit', String(limit)); url.searchParams.set('sortBy', sortBy); url.searchParams.set('sortOrder', sortOrder);
  if (search) url.searchParams.set('search', search);
  if (sector) url.searchParams.set('sector', sector);

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (process.env.BRAPI_API_KEY) headers.Authorization = 'Bearer ' + process.env.BRAPI_API_KEY;
    const response = await fetch(url, { headers, next: { revalidate: 900 }, signal: AbortSignal.timeout(10000) });
    if (response.ok) {
      const payload = await response.json() as { stocks?: Array<Record<string, unknown>>; results?: Array<Record<string, unknown>>; availableSectors?: string[]; requestedAt?: string; totalCount?: number };
      const assets = (payload.stocks ?? payload.results ?? []).flatMap((item) => {
        const symbol = String(item.stock ?? item.symbol ?? '').trim().toUpperCase();
        if (!/^[A-Z0-9]{4,7}$/.test(symbol)) return [];
        const number = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : null;
        return [{ symbol, name: String(item.name ?? symbol), close: number(item.close), changePercent: number(item.change), changeAbsolute: number(item.change_abs), volume: number(item.volume), marketCap: number(item.market_cap ?? item.market_cap_basic), sector: typeof item.sector === 'string' ? item.sector : null, subsector: typeof item.subSector === 'string' ? item.subSector : typeof item.subsector === 'string' ? item.subsector : null, subType: typeof item.subType === 'string' ? item.subType : null, logo: typeof item.logo === 'string' ? item.logo : null }];
      });
      if (assets.length) return NextResponse.json({ status: 'ok', assets, count: assets.length, totalCount: payload.totalCount ?? assets.length, availableSectors: payload.availableSectors ?? [], requestedAt: payload.requestedAt ?? new Date().toISOString(), source: 'brapi.dev', sourceUrl: 'https://brapi.dev/docs/acoes/list', methodology: 'Lista e último fechamento conforme cobertura do provedor.' }, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' } });
    }
  } catch { /* fallback sem chave abaixo */ }

  const assets = await fallbackCatalog(search, limit);
  const filtered = assets.filter((item) => !sector || item.sector === sector);
  const hasQuotes = filtered.some((item) => item.close !== null);
  return NextResponse.json({
    status: filtered.length ? 'ok' : 'no_data', assets: filtered, count: filtered.length, totalCount: filtered.length,
    availableSectors: [], requestedAt: new Date().toISOString(),
    source: hasQuotes ? 'Yahoo Finance · gráfico público alternativo' : 'Catálogo local de acompanhamento',
    sourceUrl: 'https://finance.yahoo.com/',
    methodology: 'Fallback sem chave com seleção de ações brasileiras acompanhadas. Preços via endpoint público não oficial do Yahoo Finance, sujeito a mudanças e limites. Esta seleção não representa todas as ações listadas na B3; fundamentos e setores ficam vazios quando não há fonte validada.',
    coverage: 'Seleção alternativa de ações; filtros e ordenação funcionam sobre os ativos retornados. Campos indisponíveis permanecem vazios.',
  }, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' } });
}
