import { NextRequest, NextResponse } from 'next/server';
import { fetchCapitalList } from '@/lib/market-data/capital-agora';

export const runtime = 'nodejs';
export const revalidate = 300;

const SORT_FIELDS = new Set(['name', 'close', 'change', 'change_abs', 'volume', 'market_cap_basic']);
const MAX_LIMIT = 2000;

type BrapiAsset = {
  stock?: string;
  symbol?: string;
  name?: string;
  close?: number | null;
  change?: number | null;
  change_abs?: number | null;
  volume?: number | null;
  market_cap?: number | null;
  market_cap_basic?: number | null;
  sector?: string | null;
  subSector?: string | null;
  subsector?: string | null;
  type?: string;
  subType?: string;
  logo?: string | null;
};

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const search = (params.get('search') ?? '').trim().slice(0, 80);
  const sector = (params.get('sector') ?? '').trim().slice(0, 100);
  const sortBy = params.get('sortBy') ?? 'volume';
  const sortOrder = params.get('sortOrder') === 'asc' ? 'asc' : 'desc';
  const limit = Math.min(MAX_LIMIT, Math.max(1, Number(params.get('limit')) || MAX_LIMIT));

  if (!SORT_FIELDS.has(sortBy)) {
    return NextResponse.json({ status: 'invalid_request', message: 'Ordenação inválida.' }, { status: 400 });
  }

  const url = new URL('https://brapi.dev/api/quote/list');
  url.searchParams.set('type', 'stock');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('sortBy', sortBy);
  url.searchParams.set('sortOrder', sortOrder);
  if (search) url.searchParams.set('search', search);
  if (sector) url.searchParams.set('sector', sector);

  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
    const response = await fetch(url, {
      headers,
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const fallback = await fetchCapitalList('acoes', Math.min(limit, 200));
      const assets = fallback.assets.filter((item) => !search || item.symbol.includes(search.toUpperCase()) || item.name.toLocaleLowerCase('pt-BR').includes(search.toLocaleLowerCase('pt-BR'))).filter((item) => !sector || item.sector === sector).map((item) => ({ symbol:item.symbol,name:item.name,close:item.close,changePercent:item.changePercent,changeAbsolute:item.changeAbsolute,volume:item.volume,marketCap:item.marketCap,sector:item.sector,subsector:null,subType:null,logo:null }));
      if (assets.length) return NextResponse.json({status:'ok',assets,count:assets.length,totalCount:assets.length,availableSectors:[...new Set(assets.map(a=>a.sector).filter((x):x is string=>Boolean(x)))],requestedAt:fallback.asOf??new Date().toISOString(),source:fallback.source,sourceUrl:'https://capitalagora.com.br/api',methodology:'Último fechamento diário publicado; não é cotação intradiária. A fonte alternativa substituiu a brapi nesta consulta.',coverage:'Catálogo de ações com limite de até 200 ativos por consulta.'},{headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=600'}});
      throw new Error('brapi HTTP '+response.status+'; Capital Agora não retornou ativos para os filtros.');
    }

    const payload = await response.json() as {
      stocks?: BrapiAsset[];
      results?: BrapiAsset[];
      availableSectors?: string[];
      requestedAt?: string;
      totalCount?: number;
      currentPage?: number;
      totalPages?: number;
    };

    const assets = (payload.stocks ?? payload.results ?? []).flatMap((item) => {
      const symbol = String(item.stock ?? item.symbol ?? '').trim().toUpperCase();
      if (!symbol || !/^[A-Z0-9]{4,7}$/.test(symbol)) return [];
      const close = typeof item.close === 'number' && Number.isFinite(item.close) ? item.close : null;
      const changePercent = typeof item.change === 'number' && Number.isFinite(item.change) ? item.change : null;
      const changeAbsolute = typeof item.change_abs === 'number' && Number.isFinite(item.change_abs) ? item.change_abs : null;
      const volume = typeof item.volume === 'number' && Number.isFinite(item.volume) ? item.volume : null;
      const marketCap = typeof (item.market_cap ?? item.market_cap_basic) === 'number'
        ? (item.market_cap ?? item.market_cap_basic) as number
        : null;
      return [{
        symbol,
        name: String(item.name ?? symbol),
        close,
        changePercent,
        changeAbsolute,
        volume,
        marketCap,
        sector: item.sector ?? null,
        subsector: item.subSector ?? item.subsector ?? null,
        subType: item.subType ?? null,
        logo: item.logo ?? null,
      }];
    });

    if (!assets.length) {
      const fallback = await fetchCapitalList('acoes', Math.min(limit, 200));
      const alternative = fallback.assets.map((item) => ({symbol:item.symbol,name:item.name,close:item.close,changePercent:item.changePercent,changeAbsolute:item.changeAbsolute,volume:item.volume,marketCap:item.marketCap,sector:item.sector,subsector:null,subType:null,logo:null}));
      if (alternative.length) return NextResponse.json({status:'ok',assets:alternative,count:alternative.length,totalCount:alternative.length,availableSectors:[...new Set(alternative.map(a=>a.sector).filter((x):x is string=>Boolean(x)))],requestedAt:fallback.asOf??new Date().toISOString(),source:fallback.source,sourceUrl:'https://capitalagora.com.br/api',methodology:'Último fechamento diário publicado; não é cotação intradiária. Fonte alternativa usada porque a brapi retornou lista vazia.'},{headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=600'}});
    }

    return NextResponse.json({
      status: assets.length ? 'ok' : 'no_data',
      assets,
      count: assets.length,
      totalCount: payload.totalCount ?? assets.length,
      availableSectors: payload.availableSectors ?? [],
      requestedAt: payload.requestedAt ?? new Date().toISOString(),
      source: 'brapi.dev · lista de ativos da B3',
      sourceUrl: 'https://brapi.dev/docs/acoes/list',
      methodology: 'A listagem apresenta o último preço de fechamento e a variação informada pelo provedor. A consulta individual permite atualizar a cotação do ativo selecionado.',
      coverage: 'A lista pública retorna até 2.000 ativos por consulta. O catálogo depende da cobertura e classificação mantidas pelo provedor.',
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' },
    });
  } catch (error) {
    try { const fallback=await fetchCapitalList('acoes',Math.min(limit,200)); const assets=fallback.assets.map(item=>({symbol:item.symbol,name:item.name,close:item.close,changePercent:item.changePercent,changeAbsolute:item.changeAbsolute,volume:item.volume,marketCap:item.marketCap,sector:item.sector,subsector:null,subType:null,logo:null})); if(assets.length)return NextResponse.json({status:'ok',assets,count:assets.length,totalCount:assets.length,availableSectors:[...new Set(assets.map(a=>a.sector).filter((x):x is string=>Boolean(x)))],requestedAt:fallback.asOf??new Date().toISOString(),source:fallback.source,sourceUrl:'https://capitalagora.com.br/api',methodology:'Fechamento diário alternativo; a brapi ficou indisponível.'},{headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=600'}}); } catch {}
    return NextResponse.json({status:'provider_unavailable',message:error instanceof Error?error.message:'Não foi possível carregar a lista de ações neste momento.',assets:[],sourcesTried:['brapi.dev','Capital Agora']},{status:503,headers:{'Cache-Control':'no-store'}});
  }
}
