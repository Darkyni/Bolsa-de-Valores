export type FinanceWatchItem = {id:string;symbol:string;name:string;category:string;note:string;createdAt:string};
const KEY='finance-intelligence-watchlist-v1';
export function addFinanceWatchItem(symbol:string,name:string,category:string):{added:boolean;message:string}{
 if(typeof window==='undefined')return{added:false,message:'A lista só pode ser alterada no navegador.'};
 const clean=symbol.trim().toUpperCase();
 try{
  const parsed=JSON.parse(window.localStorage.getItem(KEY)??'[]') as unknown;
  const items:Array<FinanceWatchItem>=Array.isArray(parsed)?parsed.filter((x):x is FinanceWatchItem=>Boolean(x&&typeof x==='object'&&'symbol'in x&&'name'in x)):[];
  if(items.some(item=>item.symbol.toUpperCase()===clean))return{added:false,message:'Este ativo já está na sua lista de observação.'};
  items.push({id:window.crypto.randomUUID(),symbol:clean,name,category,note:'',createdAt:new Date().toISOString()});
  window.localStorage.setItem(KEY,JSON.stringify(items));
  window.dispatchEvent(new Event('finance-watchlist-updated'));
  return{added:true,message:'Ativo adicionado à sua lista de observação.'};
 }catch{return{added:false,message:'Não foi possível salvar neste navegador.'};}
}
