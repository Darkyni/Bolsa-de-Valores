import { NextRequest, NextResponse } from "next/server";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const ALLOWED=["BRL","USD","EUR","GBP","JPY","CHF","CAD","AUD","HKD","CNY","TWD","KRW","ARS","CLP","MXN"] as const;
type Currency=typeof ALLOWED[number];
const YAHOO_FX:Record<string,string>={USD:'BRL=X',EUR:'EURBRL=X',GBP:'GBPBRL=X',JPY:'JPYBRL=X',CHF:'CHFBRL=X',CAD:'CADBRL=X',AUD:'AUDBRL=X',HKD:'HKDBRL=X',CNY:'CNYBRL=X',TWD:'TWDBRL=X',KRW:'KRWBRL=X',MXN:'MXNBRL=X'};

export async function GET(request:NextRequest){
 const base=(request.nextUrl.searchParams.get("base")??"USD").toUpperCase();
 const quotesRaw=(request.nextUrl.searchParams.get("quotes")??"BRL,EUR,GBP,JPY").toUpperCase();
 const quotes=[...new Set(quotesRaw.split(",").map(v=>v.trim()))];
 const from=request.nextUrl.searchParams.get("from");
 const to=request.nextUrl.searchParams.get("to");
 if(!ALLOWED.includes(base as Currency)||!quotes.length||quotes.length>11||quotes.some(v=>!ALLOWED.includes(v as Currency))||quotes.includes(base)){
  return NextResponse.json({status:"invalid_request",message:"Moedas não suportadas ou parâmetros inválidos.",results:[]},{status:400});
 }
 const datePattern=/^\d{4}-\d{2}-\d{2}$/;
 if((from&&!datePattern.test(from))||(to&&!datePattern.test(to))||(from&&to&&from>to)){
  return NextResponse.json({status:"invalid_date",message:"Informe datas válidas no formato AAAA-MM-DD.",results:[]},{status:400});
 }
 const url=new URL("https://api.frankfurter.dev/v2/rates");
 url.searchParams.set("base",base);url.searchParams.set("quotes",quotes.join(","));
 if(from)url.searchParams.set("from",from);
 if(to)url.searchParams.set("to",to);
 try{
  if(!from&&!to&&quotes.length===1&&quotes[0]==='BRL'&&YAHOO_FX[base]){
   try{
    const yahooUrl=new URL('https://query1.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(YAHOO_FX[base]));
    yahooUrl.searchParams.set('range','1d');yahooUrl.searchParams.set('interval','5m');
    const live=await fetch(yahooUrl,{cache:'no-store',signal:AbortSignal.timeout(7000),headers:{Accept:'application/json','User-Agent':'Mozilla/5.0 KryptonFinance/1.0'}});
    if(live.ok){
     const body=await live.json() as {chart?:{result?:Array<{meta?:{regularMarketPrice?:number;regularMarketTime?:number}}>;error?:{description?:string}}};
     const meta=body.chart?.result?.[0]?.meta;const rate=meta?.regularMarketPrice;
     if(typeof rate==='number'&&Number.isFinite(rate)&&rate>0){
      const asOf=typeof meta?.regularMarketTime==='number'?new Date(meta.regularMarketTime*1000).toISOString():new Date().toISOString();
      return NextResponse.json({status:'ok',source:'Yahoo Finance · câmbio indicativo',sourceUrl:'https://finance.yahoo.com/currencies/',methodology:'Taxa cambial indicativa obtida do mercado de câmbio via Yahoo Finance. Pode ter atraso, spread e divergência em relação à taxa efetiva da corretora.',retrievedAt:new Date().toISOString(),refreshIntervalSeconds:60,base,results:[{date:asOf,base,quote:'BRL',rate}]},{headers:{'Cache-Control':'no-store','CDN-Cache-Control':'no-store','Vercel-CDN-Cache-Control':'no-store'}});
     }
    }
   }catch{/* fallback para a taxa diária institucional */}
  }
  const response=await fetch(url,{next:{revalidate:from?3600:60},signal:AbortSignal.timeout(10000),headers:{Accept:"application/json"}});
  if(!response.ok)return NextResponse.json({status:"provider_unavailable",message:"Frankfurter respondeu HTTP "+response.status,results:[]},{status:503});
  const payload=await response.json() as Array<{date:string;base:string;quote:string;rate:number}>;
  const results=payload.filter(row=>Number.isFinite(row.rate)&&row.rate>0).map(row=>({date:row.date,base:row.base,quote:row.quote,rate:row.rate}));
  return NextResponse.json({status:results.length?"ok":"no_data",source:"Frankfurter · taxas de referência agregadas de bancos centrais",sourceUrl:"https://frankfurter.dev/",methodology:"Taxas médias de referência publicadas por bancos centrais e outras fontes institucionais. Não são cotações de compra/venda executáveis nem dados intradiários.",retrievedAt:new Date().toISOString(),refreshIntervalSeconds:60,base,results},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=300"}});
 }catch{
  return NextResponse.json({status:"provider_unavailable",message:"Não foi possível consultar as taxas de referência agora.",results:[]},{status:503});
 }
}
