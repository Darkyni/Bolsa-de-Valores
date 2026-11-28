import { NextRequest, NextResponse } from 'next/server';
import { fetchCapitalList } from '@/lib/market-data/capital-agora';
import { fetchBolsaiFiiDetails } from '@/lib/market-data/bolsai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SYMBOL = /^[A-Z0-9]{5,6}$/;

export async function GET(request: NextRequest) {
  const symbols = [...new Set((request.nextUrl.searchParams.get('symbols') ?? 'MXRF11,HGLG11')
    .split(',').map((item) => item.trim().toUpperCase()).filter(Boolean))];

  if (!symbols.length || symbols.length > 20 || symbols.some((symbol) => !SYMBOL.test(symbol))) {
    return NextResponse.json({
      status: 'invalid_request',
      message: 'Informe de 1 a 20 tickers válidos de fundos imobiliários.',
      results: [],
    }, { status: 400 });
  }

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = `Bearer ${process.env.BRAPI_API_KEY}`;
  const url = new URL('https://brapi.dev/api/v2/fii/indicators');
  url.searchParams.set('symbols', symbols.join(','));

  try {
    const response = await fetch(url, {
      headers,
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      const fallback = await fetchCapitalList('fiis', 200);
      const results = fallback.assets.filter(item => symbols.includes(item.symbol)).map(item => ({symbol:item.symbol,name:item.name,price:item.close,navPerShare:null,priceToNav:item.priceToBook,dividendYield12m:item.dividendYield,dividendYield1m:null,monthlyReturn:null,totalInvestors:null,equity:null,totalAssets:null,segmentType:item.sector,segment:item.sector,asOfDate:item.asOf}));
      if (results.length) return NextResponse.json({status:'ok',source:'Capital Agora · indicadores disponíveis na listagem',sourceUrl:'https://capitalagora.com.br/api/fiis',requestedAt:fallback.asOf??new Date().toISOString(),results,missingSymbols:symbols.filter(s=>!results.some(r=>r.symbol===s)),methodology:'Indicadores alternativos publicados pela fonte. Campos ausentes permanecem nulos; a cobertura e a data de referência são as da fonte.'},{headers:{'Cache-Control':'public, s-maxage=1800, stale-while-revalidate=3600'}});
      if(process.env.BOLSAI_API_KEY){const details=await Promise.allSettled(symbols.map(symbol=>fetchBolsaiFiiDetails(symbol)));const results=details.flatMap((entry,index)=>{if(entry.status!=='fulfilled')return[];const row=entry.value;return[{symbol:String(row.ticker??symbols[index]),name:String(row.name??symbols[index]),price:typeof row.close_price==='number'?row.close_price:null,navPerShare:typeof row.book_value_per_share==='number'?row.book_value_per_share:null,priceToNav:typeof row.pvp==='number'?row.pvp:null,dividendYield12m:typeof row.dividend_yield_ttm==='number'?row.dividend_yield_ttm/100:null,dividendYield1m:null,monthlyReturn:null,totalInvestors:typeof row.total_shareholders==='number'?row.total_shareholders:null,equity:typeof row.net_asset_value==='number'?row.net_asset_value:null,totalAssets:null,segmentType:typeof row.segment==='string'?row.segment:null,segment:typeof row.segment==='string'?row.segment:null,asOfDate:typeof row.reference_date==='string'?row.reference_date:null}];});if(results.length)return NextResponse.json({status:'ok',source:'Bolsai · dados B3/CVM',sourceUrl:'https://api.usebolsai.com/docs',requestedAt:new Date().toISOString(),results,missingSymbols:symbols.filter(s=>!results.some(r=>r.symbol===s)),methodology:'Indicadores do informe CVM conforme endpoint Bolsai. DY convertido de percentual para fração conforme contrato da interface.'},{headers:{'Cache-Control':'public, s-maxage=1800, stale-while-revalidate=3600'}});}
      return NextResponse.json({status:'provider_unavailable',message:'brapi, Capital Agora e Bolsai não retornaram indicadores para os tickers solicitados.',results:[],source:'brapi.dev / Capital Agora / Bolsai'},{status:503});
    }

    const payload = await response.json() as {
      fiis?: Array<Record<string, unknown>>;
      requestedAt?: string;
    };

    const results = (payload.fiis ?? []).map((item) => ({
      symbol: String(item.symbol ?? ''),
      name: String(item.name ?? item.symbol ?? ''),
      price: typeof item.price === 'number' ? item.price : null,
      navPerShare: typeof item.navPerShare === 'number' ? item.navPerShare : null,
      priceToNav: typeof item.priceToNav === 'number' ? item.priceToNav : null,
      dividendYield12m: typeof item.dividendYield12m === 'number' ? item.dividendYield12m : null,
      dividendYield1m: typeof item.dividendYield1m === 'number' ? item.dividendYield1m : null,
      monthlyReturn: typeof item.monthlyReturn === 'number' ? item.monthlyReturn : null,
      totalInvestors: typeof item.totalInvestors === 'number' ? item.totalInvestors : null,
      equity: typeof item.equity === 'number' ? item.equity : null,
      totalAssets: typeof item.totalAssets === 'number' ? item.totalAssets : null,
      segmentType: typeof item.segmentType === 'string' ? item.segmentType : null,
      segment: typeof item.segmentoAtuacao === 'string' ? item.segmentoAtuacao : null,
      asOfDate: typeof item.asOfDate === 'string' ? item.asOfDate : null,
    }));

    return NextResponse.json({
      status: results.length ? 'ok' : 'no_data',
      source: 'brapi.dev · indicadores de FIIs',
      sourceUrl: 'https://brapi.dev/docs/fiis/indicadores',
      requestedAt: payload.requestedAt ?? new Date().toISOString(),
      results,
      missingSymbols: symbols.filter((symbol) => !results.some((item) => item.symbol === symbol)),
      methodology: 'P/VP compara preço de mercado com valor patrimonial por cota. Dividend yield é uma fração: 0,10 equivale a 10% em 12 meses. A data do informe patrimonial é exibida separadamente.',
    }, { headers: { 'Cache-Control': 'public, s-maxage=1800, stale-while-revalidate=3600' } });
  } catch (error) {
    try { const fallback=await fetchCapitalList('fiis',200); const results=fallback.assets.filter(item=>symbols.includes(item.symbol)).map(item=>({symbol:item.symbol,name:item.name,price:item.close,navPerShare:null,priceToNav:item.priceToBook,dividendYield12m:item.dividendYield,dividendYield1m:null,monthlyReturn:null,totalInvestors:null,equity:null,totalAssets:null,segmentType:item.sector,segment:item.sector,asOfDate:item.asOf})); if(results.length)return NextResponse.json({status:'ok',source:'Capital Agora · indicadores disponíveis na listagem',sourceUrl:'https://capitalagora.com.br/api/fiis',requestedAt:fallback.asOf??new Date().toISOString(),results,missingSymbols:symbols.filter(s=>!results.some(r=>r.symbol===s)),methodology:'Indicadores alternativos disponíveis; campos não publicados permanecem nulos.'},{headers:{'Cache-Control':'public, s-maxage=1800, stale-while-revalidate=3600'}}); } catch {}
    return NextResponse.json({status:'provider_unavailable',message:error instanceof Error?error.message:'Não foi possível consultar os indicadores dos FIIs neste momento.',results:[],sourcesTried:['brapi.dev','Capital Agora']},{status:503});
  }
}
