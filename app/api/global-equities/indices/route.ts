import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const INDICES = [
  { symbol: '^GSPC', name: 'S&P 500', region: 'Estados Unidos' },
  { symbol: '^IXIC', name: 'Nasdaq Composite', region: 'Estados Unidos' },
  { symbol: '^DJI', name: 'Dow Jones', region: 'Estados Unidos' },
  { symbol: '^RUT', name: 'Russell 2000', region: 'Estados Unidos' },
  { symbol: '^STOXX50E', name: 'Euro Stoxx 50', region: 'Europa' },
  { symbol: '^GDAXI', name: 'DAX', region: 'Alemanha' },
  { symbol: '^FTSE', name: 'FTSE 100', region: 'Reino Unido' },
  { symbol: '^N225', name: 'Nikkei 225', region: 'Japão' },
  { symbol: '^HSI', name: 'Hang Seng', region: 'Hong Kong' },
  { symbol: '000001.SS', name: 'Shanghai Composite', region: 'China' },
  { symbol: '^TWII', name: 'Taiwan Weighted', region: 'Taiwan' },
  { symbol: '^KS11', name: 'KOSPI', region: 'Coreia do Sul' },
];

export async function GET() {
  const results = await Promise.allSettled(INDICES.map(async (index) => {
    const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(index.symbol)}`);
    url.searchParams.set('range','5d'); url.searchParams.set('interval','1d');
    const response = await fetch(url,{headers:{Accept:'application/json','User-Agent':'Mozilla/5.0 KryptonFinance/1.0'},next:{revalidate:300},signal:AbortSignal.timeout(8000)});
    if(!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json() as {chart?:{result?:Array<{meta?:{currency?:string;regularMarketPrice?:number;regularMarketTime?:number};timestamp?:number[];indicators?:{quote?:Array<{close?:Array<number|null>}>}}>}};
    const result=payload.chart?.result?.[0]; const closes=result?.indicators?.quote?.[0]?.close??[];
    const valid=closes.filter((value):value is number=>typeof value==='number'&&Number.isFinite(value));
    const current=result?.meta?.regularMarketPrice??valid.at(-1)??null;
    const previous=valid.length>1?valid.at(-2)??null:null;
    if(current===null) throw new Error('Cotação não retornada');
    return {...index,price:current,currency:result?.meta?.currency??'USD',changePercent:previous&&previous>0?((current-previous)/previous)*100:null,asOf:result?.meta?.regularMarketTime?new Date(result.meta.regularMarketTime*1000).toISOString():null};
  }));
  const data=results.flatMap((result)=>result.status==='fulfilled'?[result.value]:[]);
  return NextResponse.json({indices:data,source:'Yahoo Finance Chart · referência indicativa',checkedAt:new Date().toISOString(),coverage:`${data.length} de ${INDICES.length} índices retornados pelo provedor`},{headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=600'}});
}
