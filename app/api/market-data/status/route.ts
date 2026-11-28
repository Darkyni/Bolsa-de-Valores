import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Probe = { id: string; label: string; url: string; headers?: HeadersInit };
const providers = [
 {id:"bcb_sgs",label:"Banco Central — SGS",configured:true,coverage:["CDI","Selic","IPCA","câmbio PTAX"],note:"Séries estatísticas oficiais; frequência e data de referência variam por indicador."},
 {id:"bcb_news",label:"Banco Central — notícias RSS",configured:true,coverage:["Comunicados","Notícias oficiais"],note:"Feed oficial RSS integrado; o formato pode mudar sem aviso."},
 {id:"bcb_copom_calendar",label:"Banco Central — calendário Copom",configured:true,coverage:["Reuniões Copom publicadas"],note:"Calendário de reuniões; não equivale à agenda econômica completa."},
 {id:"brapi_quotes",label:"brapi.dev — ações e FIIs",configured:true,coverage:["Cotações brasileiras","Histórico conforme plano"],note:"Agregador independente, não feed oficial B3. Cobertura, atraso e limites variam; token amplia a cobertura."},
 {id:"brapi_treasury",label:"brapi.dev — Tesouro Direto",configured:true,coverage:["Taxas e preços indicativos"],note:"Amostra limitada; sempre conferir a data-base de cada título."},
 {id:"kraken_public",label:"Kraken Spot — API pública",configured:true,coverage:["Pares cripto em USD","Ticker e candles diários"],note:"Preço específico da exchange, não média global. Sem chave para endpoints públicos."},
 {id:"coingecko_fallback",label:"CoinGecko — agregador cripto",configured:true,coverage:["Preço agregado em USD","Histórico de mercado"],note:"Fallback quando a Kraken não retorna um par. API pública sujeita a limites dinâmicos; chave Demo gratuita opcional aumenta previsibilidade."},
 {id:"frankfurter_fx",label:"Frankfurter — câmbio de referência",configured:true,coverage:["USD, EUR, GBP, JPY e outras moedas","Séries diárias e históricas"],note:"Agrega fontes de bancos centrais; taxa de referência, não cotação executável. Sem chave."},
 {id:"cvm_open_data",label:"CVM — fundos",configured:Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL&&process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),coverage:["Cadastro de fundos","Informes diários"],note:"Exige Supabase, migrações SQL e ingestão CVM configurados."},
 {id:"b3_market_data",label:"B3 — dados oficiais licenciados",configured:Boolean(process.env.B3_DATA_API_URL&&process.env.B3_DATA_API_KEY),coverage:["Dados oficiais e eventos corporativos"],note:"Exige contrato, licença e autorização de redistribuição; a plataforma não presume acesso gratuito."},
 {id:"fixed_income_private",label:"Renda fixa privada",configured:false,coverage:["CDB","LCI/LCA","Debêntures"],note:"Ainda sem feed gratuito amplo e validado de ofertas por emissor. Não serão inventadas taxas."},
 {id:"international_indices",label:"Índices e commodities internacionais",configured:false,coverage:["Índices globais","Commodities"],note:"Integração de cotações ainda pendente; câmbio de referência já disponível separadamente."},
];

async function probe(id:string,url:string,headers?:HeadersInit){
 const started=Date.now();
 try{
  const response=await fetch(url,{headers,cache:"no-store",signal:AbortSignal.timeout(5000)});
  return {id,availability:response.ok?"reachable":"provider_error",httpStatus:response.status,latencyMs:Date.now()-started};
 }catch{
  return {id,availability:"unreachable",httpStatus:null,latencyMs:Date.now()-started};
 }
}

export async function GET(request:NextRequest){
 const shouldProbe=request.nextUrl.searchParams.get("probe")==="1";
 let health:Array<{id:string;availability:string;httpStatus:number|null;latencyMs:number}>=[];
 if(shouldProbe){
  const headers:HeadersInit={Accept:"application/json"};
  if(process.env.BRAPI_API_KEY)headers.Authorization="Bearer "+process.env.BRAPI_API_KEY;
  const probes:Probe[]=[
   {id:"bcb_sgs",label:"BCB",url:"https://api.bcb.gov.br/dados/serie/bcdata.sgs.432/dados/ultimos/1?formato=json"},
   {id:"brapi_quotes",label:"brapi",url:"https://brapi.dev/api/quote/PETR4",headers},
   {id:"kraken_public",label:"Kraken",url:"https://api.kraken.com/0/public/Ticker?pair=XBTUSD"},
   {id:"frankfurter_fx",label:"Frankfurter",url:"https://api.frankfurter.dev/v2/rates?base=USD&quotes=BRL"},
  ];
  health=await Promise.all(probes.map(p=>probe(p.id,p.url,p.headers)));
 }
 const result=providers.map(provider=>{
  const check=health.find(item=>item.id===provider.id);
  return {...provider,status:!provider.configured?"not_configured":check?.availability??"implemented_not_checked",health:check??null};
 });
 return NextResponse.json({
  generatedAt:new Date().toISOString(),
  probePerformed:shouldProbe,
  policy:"Integração implementada não significa feed em tempo real nem licença de redistribuição. A verificação testa apenas a resposta HTTP do endpoint, não a qualidade de cada ativo.",
  providers:result,
  summary:{total:result.length,configured:result.filter(p=>p.configured).length,pending:result.filter(p=>!p.configured).length,reachable:health.filter(p=>p.availability==="reachable").length,failed:health.filter(p=>p.availability!=="reachable").length},
 },{headers:{"Cache-Control":"no-store"}});
}
