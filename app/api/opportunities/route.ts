import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Asset = Record<string, unknown>;
type Ranked = { symbol:string; name:string; price:number|null; currency:string; score:number|null; changePercent:number|null; volume:number|null; thesis:string[]; risks:string[]; source:string; asOf:string|null; metrics:Record<string,string|number|null> };

// The route aggregates provider payloads whose schemas are validated by the consuming adapters.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function getJson(url:string):Promise<any>{
  const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(18000)});
  if(!response.ok)throw new Error('Fonte respondeu HTTP '+response.status);
  return response.json();
}
function n(value:unknown):number|null{return typeof value==='number'&&Number.isFinite(value)?value:null;}
function clamp(v:number,min=0,max=100){return Math.max(min,Math.min(max,v));}
function percentile(values:number[],value:number):number{
 const sorted=[...values].sort((a,b)=>a-b); if(sorted.length<2)return 50;
 return sorted.filter(x=>x<=value).length/sorted.length*100;
}
function rankEquities(rows:Asset[]):Ranked[]{
 const valid=rows.filter(x=>n(x.close)!==null);
 const volumes=valid.map(x=>n(x.volume)).filter((x):x is number=>x!==null&&x>0).map(x=>Math.log10(Math.max(1,x)));
 return valid.map(x=>{
  const change=n(x.changePercent);const volume=n(x.volume);
  const liquidity=volume&&volume>0?percentile(volumes,Math.log10(Math.max(1,volume))):null;
  const score=change!==null&&liquidity!==null?Math.round(clamp(50+Math.max(-15,Math.min(15,change))*1.5+(liquidity-50)*.35)):null;
  return {symbol:String(x.symbol),name:String(x.name??x.symbol),price:n(x.close),currency:'BRL',score,changePercent:change,volume,thesis:score===null?['Cotação disponível, mas faltam dados completos de variação e liquidez para pontuar.','Incluída como ativo para investigação, não como indicação de compra.']:['Liquidez relativa e variação diária observadas no mercado.','Pontuação é um filtro de acompanhamento, não valuation ou projeção.'],risks:['Não inclui balanço, dívida, valuation, governança ou guidance.','Variação diária positiva pode refletir evento pontual e reversão.'],source:'brapi.dev / Yahoo Finance (conforme resposta)',asOf:null,metrics:{'Variação diária (%)':change,'Volume negociado':volume,'Valor de mercado (R$)':n(x.marketCap)}};
 }).sort((a,b)=>(b.score??-1)-(a.score??-1)).slice(0,8);
}
function rankFiis(rows:Asset[],indicators:Asset[]):Ranked[]{
 const bySymbol=new Map(indicators.map(x=>[String(x.symbol),x]));
 return rows.flatMap(x=>{
  const i=bySymbol.get(String(x.symbol))??x;const price=n(x.close)??n(i.price);const dy=n(i.dividendYield12m);const pvp=n(i.priceToNav);const volume=n(x.volume);
  if(price===null)return [];
  const dyPct=dy===null?null:(dy<=1?dy*100:dy);
  const dyScore=dyPct===null?null:clamp(50+Math.min(dyPct,18)*2.2);
  const pvpScore=pvp===null?null:clamp(100-Math.abs(pvp-.95)*65);
  const liquidity=volume&&volume>0?65:null;
  const score=dyScore!==null&&pvpScore!==null&&liquidity!==null?Math.round(dyScore*.4+pvpScore*.4+liquidity*.2):null;
  return [{symbol:String(x.symbol),name:String(x.name??x.symbol),price,currency:'BRL',score,changePercent:n(x.changePercent),volume,thesis:score===null?['Cotação disponível; DY e/ou P/VP não foram validados pelo provedor.','Exibido como ativo para acompanhamento, sem classificação de qualidade.']:['Indicadores publicados pelo provedor: dividend yield de 12 meses e relação preço/valor patrimonial.','Pontuação combina DY, P/VP e disponibilidade de liquidez.'],risks:['DY passado não garante distribuição futura.','P/VP baixo pode refletir risco de crédito, vacância ou deterioração patrimonial.','Não há avaliação automática de qualidade dos imóveis, CRIs ou gestão.'],source:'brapi.dev / Yahoo Finance · indicadores quando disponíveis',asOf:typeof i.asOfDate==='string'?i.asOfDate:null,metrics:{'DY 12 meses (%)':dyPct,'P/VP':pvp,'Cotistas':n(i.totalInvestors),'Volume negociado':volume}}];
 }).sort((a,b)=>(b.score??-1)-(a.score??-1)).slice(0,8);
}
function rankCrypto(rows:Asset[]):Ranked[]{
 const valid=rows.filter(x=>n(x.price)!==null);
 const vols=valid.map(x=>n(x.volume)).filter((x):x is number=>x!==null&&x>0).map(x=>Math.log10(Math.max(1,x)));
 return valid.map(x=>{
  const change=n(x.changePercent);const volume=n(x.volume);
  const liq=volume&&volume>0?percentile(vols,Math.log10(Math.max(1,volume))):null;
  const score=liq!==null&&change!==null?Math.round(clamp(65+(liq-50)*.45-Math.min(Math.abs(change),25)*.8)):null;
  return {symbol:String(x.symbol),name:String(x.name??x.symbol),price:n(x.price),currency:String(x.currency??'USD'),score,changePercent:change,volume,thesis:score===null?['Preço disponível, mas faltam dados completos de volume e variação para pontuação.','Incluído para acompanhamento, não como recomendação de compra.']:['Liquidez relativa e preço observados em mercado spot.','A pontuação penaliza oscilações diárias muito intensas.'],risks:['Criptoativos podem sofrer perdas abruptas e risco de custódia, protocolo e regulação.','Preço e volume refletem a exchange/provedor informado, não todo o mercado.'],source:String(x.source??'Kraken / CoinGecko'),asOf:typeof x.asOf==='string'?x.asOf:null,metrics:{'Variação 24h (%)':change,'Volume 24h':volume}};
 }).sort((a,b)=>(b.score??-1)-(a.score??-1)).slice(0,8);
}
export async function GET(request:NextRequest){
 const origin=request.nextUrl.origin;
 // eslint-disable-next-line @typescript-eslint/no-explicit-any
 const results:any[]=[];
 const errors:string[]=[];
 // eslint-disable-next-line @typescript-eslint/no-explicit-any
 const run=async(name:string,path:string,build:(data:any)=>any)=>{
  try{const data=await getJson(new URL(path,origin).toString());results.push(build(data));}
  catch(e){errors.push(name+': '+(e instanceof Error?e.message:'fonte indisponível'));results.push({id:name,status:'unavailable',items:[],message:'Dados indisponíveis nesta atualização.'});}
 };
 await Promise.all([
  run('Ações','/api/market-data/equities?limit=120&sortBy=volume&sortOrder=desc',(d)=>({id:'equities',name:'Ações brasileiras',status:'ok',items:rankEquities(d.assets??[]),source:d.source,sourceUrl:d.sourceUrl,asOf:d.requestedAt,method:'Variação diária, volume relativo e valor de mercado; sem análise fundamentalista.'})),
  run('FIIs','/api/market-data/catalog?class=fii&page=1',(d)=>({id:'fiis',name:'Fundos imobiliários',status:'ok',raw:d.assets??[],source:d.source,sourceUrl:d.sourceUrl,asOf:d.requestedAt})),
  run('Criptoativos','/api/market-data/catalog?class=crypto',(d)=>({id:'cryptoCatalog',assets:d.assets??[]})),
  run('Renda fixa','/api/market-data/treasury',(d)=>({id:'fixedIncome',name:'Tesouro Direto',status:d.status==='ok'?'ok':'unavailable',items:(d.results??[]).filter((x:Asset)=>!x.isStale&&n(x.sellRate)!==null).sort((a:Asset,b:Asset)=>(n(b.sellRate)??0)-(n(a.sellRate)??0)).slice(0,8).map((x:Asset)=>({symbol:String(x.symbol),name:String(x.bondType)+' · '+String(x.maturityDate),price:n(x.buyPrice),currency:'BRL',score:null,changePercent:null,volume:null,thesis:['Taxa de venda indicativa publicada pelo Tesouro Nacional.','Compare indexador, vencimento e taxa líquida conforme tributação e prazo.'],risks:['Preço pode oscilar antes do vencimento; venda antecipada sujeita à marcação a mercado.','Taxa da manhã não é oferta garantida para o investidor.'],source:'Tesouro Nacional · Tesouro Transparente',asOf:String(x.baseDate),metrics:{'Taxa de venda (% a.a.)':n(x.sellRate),'Taxa de compra (% a.a.)':n(x.buyRate),'Vencimento':String(x.maturityDate),'Indexador':String(x.indexer)}})),source:'Tesouro Nacional · Tesouro Transparente',sourceUrl:d.sourceUrl,asOf:d.requestedAt,message:d.note})),
 ]);
 const fii=results.find(x=>x.id==='fiis');
 if(fii?.raw?.length){
  try{
   const symbols=fii.raw.map((x:Asset)=>String(x.symbol)).slice(0,20);
   const ind=await getJson(new URL('/api/market-data/fii/indicators?symbols='+symbols.join(','),origin).toString());
   fii.items=rankFiis(fii.raw,ind.results??[]);fii.method=ind.methodology;fii.source=ind.source??fii.source;delete fii.raw;
   fii.status=fii.items.length?'ok':'insufficient_data';
  }catch{fii.items=[];fii.status='insufficient_data';fii.message='Indicadores de DY e P/VP não estão disponíveis para uma classificação confiável.';delete fii.raw;}
 }
 const crypto=results.find(x=>x.id==='cryptoCatalog');
 if(crypto){
  try{
   const symbols=(crypto.assets??[]).map((x:Asset)=>String(x.symbol)).slice(0,10);
   const quotes=await getJson(new URL('/api/market-data/quotes?class=crypto&symbols='+symbols.join(','),origin).toString());
   const cryptoResult={id:'crypto',name:'Criptoativos',status:quotes.status==='ok'?'ok':'unavailable',items:rankCrypto(quotes.results??[]),source:'Kraken Spot / CoinGecko',sourceUrl:'https://www.coingecko.com/en/api',asOf:quotes.checkedAt,method:'Liquidez relativa e penalização de oscilação diária; não mede fundamentos de rede.'};
   results[results.indexOf(crypto)]=cryptoResult;
  }catch{results[results.indexOf(crypto)]={id:'crypto',name:'Criptoativos',status:'unavailable',items:[],message:'Cotações indisponíveis.'};}
 }
 results.push({id:'funds',name:'Fundos de investimento',status:'insufficient_data',items:[],message:'A base atual permite pesquisa cadastral e observações de fundos específicos, mas não oferece universo completo e comparável de retorno, risco, taxas e benchmark. Não há ranking confiável ainda.'});
 const normalized=results.filter(x=>x.id!=='cryptoCatalog');
 return NextResponse.json({status:'ok',generatedAt:new Date().toISOString(),horizons:{short:'Radar de dados atuais e indicadores de mercado; não é projeção de retorno.',medium:'Exige fundamentos, séries históricas e cenários; não publicar classificação sem cobertura.',long:'Exige avaliação de qualidade, valuation, risco e capacidade de atravessar ciclos; não publicar classificação sem cobertura.'},categories:normalized,errors,disclaimer:'Classificações são filtros quantitativos limitados aos campos disponíveis, não recomendações personalizadas nem previsão de rentabilidade. Confirme dados, riscos, custos e adequação antes de investir.'},{headers:{'Cache-Control':'public, s-maxage=900, stale-while-revalidate=1800'}});
}
