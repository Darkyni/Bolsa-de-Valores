import { NextRequest, NextResponse } from "next/server";

export const runtime="nodejs";
export const dynamic="force-dynamic";
const ALLOWED=["BRL","USD","EUR","GBP","JPY","CHF","CAD","AUD","HKD","CNY","TWD","KRW","ARS","CLP","MXN"] as const;
type Currency=typeof ALLOWED[number];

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
  const response=await fetch(url,{next:{revalidate:from?3600:60},signal:AbortSignal.timeout(10000),headers:{Accept:"application/json"}});
  if(!response.ok)return NextResponse.json({status:"provider_unavailable",message:"Frankfurter respondeu HTTP "+response.status,results:[]},{status:503});
  const payload=await response.json() as Array<{date:string;base:string;quote:string;rate:number}>;
  const results=payload.filter(row=>Number.isFinite(row.rate)&&row.rate>0).map(row=>({date:row.date,base:row.base,quote:row.quote,rate:row.rate}));
  return NextResponse.json({status:results.length?"ok":"no_data",source:"Frankfurter · taxas de referência agregadas de bancos centrais",sourceUrl:"https://frankfurter.dev/",methodology:"Taxas médias de referência publicadas por bancos centrais e outras fontes institucionais. Não são cotações de compra/venda executáveis nem dados intradiários.",retrievedAt:new Date().toISOString(),refreshIntervalSeconds:60,base,results},{headers:{"Cache-Control":"public, s-maxage=60, stale-while-revalidate=300"}});
 }catch{
  return NextResponse.json({status:"provider_unavailable",message:"Não foi possível consultar as taxas de referência agora.",results:[]},{status:503});
 }
}
