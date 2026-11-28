type AssetClass = 'equity' | 'fii';
type BolsaiQuote = {symbol:string;name:string;price:number;currency:'BRL';changeAbsolute?:number;changePercent?:number;volume?:number;asOf?:string;source:string;sourceUrl:string;status:'close';notes:string[]};
const apiBase='https://api.usebolsai.com/api/v1';
export async function fetchBolsaiQuote(symbol:string,assetClass:AssetClass):Promise<BolsaiQuote>{
 const key=process.env.BOLSAI_API_KEY;
 if(!key)throw new Error('BOLSAI_API_KEY não configurada.');
 const path=assetClass==='fii'?'/fiis/':'/stocks/';
 const url=apiBase+path+encodeURIComponent(symbol)+(assetClass==='fii'?'':'/quote');
 const response=await fetch(url,{headers:{Accept:'application/json','X-API-Key':key},next:{revalidate:300},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('Bolsai respondeu HTTP '+response.status);
 const row=await response.json() as Record<string,unknown>;
 const price=assetClass==='fii'?row.close_price:row.close;
 const symbolValue=String(row.ticker??symbol).toUpperCase();
 if(typeof price!=='number'||!Number.isFinite(price)||price<=0)throw new Error('Bolsai não retornou preço válido.');
 const change=typeof row.daily_change_pct==='number'?row.daily_change_pct:undefined;
 return {symbol:symbolValue,name:String(row.name??row.corporate_name??symbolValue),price,currency:'BRL',changeAbsolute:typeof row.daily_change==='number'?row.daily_change:undefined,changePercent:change,volume:typeof row.volume==='number'?row.volume:undefined,asOf:typeof row.trade_date==='string'?row.trade_date:typeof row.reference_date==='string'?row.reference_date:undefined,source:'Bolsai · dados B3/CVM',sourceUrl:'https://api.usebolsai.com/docs',status:'close',notes:['Fechamento diário fornecido por fonte alternativa; não é cotação intradiária.','Plano gratuito anunciado com 200 requisições/dia; sujeito a chave e limites do provedor.']};
}
export async function fetchBolsaiFiiDetails(symbol:string):Promise<Record<string,unknown>>{
 const key=process.env.BOLSAI_API_KEY;
 if(!key)throw new Error('BOLSAI_API_KEY não configurada.');
 const response=await fetch(apiBase+'/fiis/'+encodeURIComponent(symbol),{headers:{Accept:'application/json','X-API-Key':key},next:{revalidate:1800},signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw new Error('Bolsai respondeu HTTP '+response.status);
 return await response.json() as Record<string,unknown>;
}

export async function fetchBolsaiTreasury():Promise<Array<Record<string,unknown>>>{
 const key=process.env.BOLSAI_API_KEY;
 if(!key)throw new Error('BOLSAI_API_KEY não configurada.');
 const response=await fetch(apiBase+'/tesouro/',{headers:{Accept:'application/json','X-API-Key':key},next:{revalidate:3600},signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new Error('Bolsai respondeu HTTP '+response.status);
 const payload=await response.json() as {bonds?:Array<Record<string,unknown>>};
 return payload.bonds??[];
}
