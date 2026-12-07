import { NextRequest, NextResponse } from 'next/server';
import { GLOBAL_EQUITY_NEWS_CATALOG } from '@/lib/global-equities/news-catalog';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Relationship = 'ticker' | 'company' | 'fund' | 'manager' | 'holdings' | 'sector';
type AssetNewsProfile = { name: string; aliases: string[]; manager?: string[]; sector: string[]; holdings?: string[]; isEtf?: boolean };
type NewsItem = { title: string; originalTitle: string; description: string; link: string; source: string; publishedAt: string | null; category: string; language: string; relationshipType: Relationship; relevance: number };
type FeedItem = { title: string; link: string; description: string; publishedAt: string | null; source: string };

const PROFILES: Record<string, AssetNewsProfile> = {
  NVDA:{name:'NVIDIA Corporation',aliases:['NVIDIA','NVDA'],sector:['artificial intelligence','AI chips','GPU','data center']},
  AMD:{name:'Advanced Micro Devices',aliases:['AMD','Advanced Micro Devices'],sector:['semiconductor','AI chips','GPU']},
  AVGO:{name:'Broadcom',aliases:['Broadcom','AVGO'],sector:['semiconductor','networking chips','AI infrastructure']},
  MSFT:{name:'Microsoft',aliases:['Microsoft','MSFT'],sector:['Azure','cloud computing','artificial intelligence']},
  AMZN:{name:'Amazon',aliases:['Amazon','AMZN','AWS'],sector:['cloud computing','e-commerce','AWS']},
  GOOGL:{name:'Alphabet',aliases:['Alphabet','Google','GOOGL'],sector:['Google Cloud','artificial intelligence','online advertising']},
  META:{name:'Meta Platforms',aliases:['Meta Platforms','Meta','Facebook'],sector:['artificial intelligence','social media','advertising']},
  PLTR:{name:'Palantir Technologies',aliases:['Palantir','Palantir Technologies','PLTR'],sector:['artificial intelligence','data analytics','AIP platform']},
  NET:{name:'Cloudflare',aliases:['Cloudflare','NET'],sector:['cloud computing','network security','edge computing']},
  IHAK:{name:'iShares Cybersecurity and Tech ETF',aliases:['iShares Cybersecurity and Tech ETF','IHAK'],manager:['BlackRock','iShares'],sector:['cybersecurity','network security'],holdings:['CrowdStrike','Palo Alto Networks','Fortinet','Cloudflare'],isEtf:true},
  BIHA39:{name:'iShares Cybersecurity and Tech ETF BDR',aliases:['BIHA39','iShares Cybersecurity and Tech ETF'],manager:['BlackRock','iShares'],sector:['cybersecurity','network security'],holdings:['CrowdStrike','Palo Alto Networks','Fortinet','Cloudflare'],isEtf:true},
  BBUG39:{name:'Global X Cybersecurity ETF BDR',aliases:['BBUG39','Global X Cybersecurity ETF'],manager:['Global X','Mirae Asset'],sector:['cybersecurity','network security'],holdings:['CrowdStrike','Palo Alto Networks','Fortinet','Cloudflare'],isEtf:true},
  QTUM:{name:'Defiance Quantum ETF',aliases:['Defiance Quantum ETF','QTUM'],manager:['Defiance ETFs'],sector:['quantum computing','quantum technology'],holdings:['IonQ','Rigetti Computing','D-Wave Quantum','Quantum Computing Inc'],isEtf:true},
  QQQ:{name:'Invesco QQQ Trust',aliases:['Invesco QQQ Trust','QQQ'],manager:['Invesco'],sector:['Nasdaq-100','technology stocks'],holdings:['NVIDIA','Microsoft','Apple','Amazon','Alphabet'],isEtf:true},
  QQQM:{name:'Invesco NASDAQ 100 ETF',aliases:['Invesco NASDAQ 100 ETF','QQQM'],manager:['Invesco'],sector:['Nasdaq-100','technology stocks'],holdings:['NVIDIA','Microsoft','Apple','Amazon','Alphabet'],isEtf:true},
  VOO:{name:'Vanguard S&P 500 ETF',aliases:['Vanguard S&P 500 ETF','VOO'],manager:['Vanguard'],sector:['S&P 500','US equities'],holdings:['NVIDIA','Microsoft','Apple','Amazon','Alphabet'],isEtf:true},
  IVV:{name:'iShares Core S&P 500 ETF',aliases:['iShares Core S&P 500 ETF','IVV'],manager:['BlackRock','iShares'],sector:['S&P 500','US equities'],holdings:['NVIDIA','Microsoft','Apple','Amazon','Alphabet'],isEtf:true},
  SPY:{name:'SPDR S&P 500 ETF Trust',aliases:['SPDR S&P 500 ETF Trust','SPY'],manager:['State Street','SPDR'],sector:['S&P 500','US equities'],holdings:['NVIDIA','Microsoft','Apple','Amazon','Alphabet'],isEtf:true},
  SCHD:{name:'Schwab US Dividend Equity ETF',aliases:['Schwab US Dividend Equity ETF','SCHD'],manager:['Charles Schwab'],sector:['dividend stocks','US dividend equities'],holdings:['PepsiCo','Coca-Cola','Home Depot'],isEtf:true},
  SMH:{name:'VanEck Semiconductor ETF',aliases:['VanEck Semiconductor ETF','SMH'],manager:['VanEck'],sector:['semiconductor','chip industry'],holdings:['NVIDIA','TSMC','Broadcom','AMD'],isEtf:true},
  SOXX:{name:'iShares Semiconductor ETF',aliases:['iShares Semiconductor ETF','SOXX'],manager:['BlackRock','iShares'],sector:['semiconductor','chip industry'],holdings:['NVIDIA','Broadcom','AMD','Qualcomm'],isEtf:true},
  BOTZ:{name:'Global X Robotics & Artificial Intelligence ETF',aliases:['Global X Robotics & Artificial Intelligence ETF','BOTZ'],manager:['Global X'],sector:['robotics','artificial intelligence','automation'],holdings:['NVIDIA','Intuitive Surgical','ABB'],isEtf:true},
  CIBR:{name:'First Trust NASDAQ Cybersecurity ETF',aliases:['First Trust NASDAQ Cybersecurity ETF','CIBR'],manager:['First Trust'],sector:['cybersecurity','network security'],holdings:['CrowdStrike','Palo Alto Networks','Cisco','Broadcom'],isEtf:true},
  BUG:{name:'Global X Cybersecurity ETF',aliases:['Global X Cybersecurity ETF','BUG'],manager:['Global X'],sector:['cybersecurity','network security'],holdings:['CrowdStrike','Palo Alto Networks','Fortinet'],isEtf:true},
};

const decode=(value:string)=>value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
const readTag=(xml:string,name:string)=>decode(xml.match(new RegExp('<'+name+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+name+'>','i'))?.[1]??'');
const normalize=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const matches=(text:string,term:string)=>{const haystack=' '+normalize(text)+' ';const needle=normalize(term);return needle.length>=3&&haystack.includes(' '+needle+' ');};
const category=(text:string)=>{const v=text.toLowerCase();if(/dividend|payout|distribution/.test(v))return'Dividendos';if(/earnings|revenue|quarter|profit|results/.test(v))return'Resultados financeiros';if(/artificial intelligence|\bai\b|chip|semiconductor|quantum/.test(v))return'Tecnologia e inovação';if(/acquisition|merger|deal|buyout/.test(v))return'Aquisições e fusões';if(/lawsuit|regulat|investigation|risk|recall/.test(v))return'Riscos e regulação';if(/product|launch|innovation/.test(v))return'Produtos e inovação';return'Mercado e empresa';};
async function translate(text:string){if(!text)return text;try{const url=new URL('https://translate.googleapis.com/translate_a/single');url.searchParams.set('client','gtx');url.searchParams.set('sl','auto');url.searchParams.set('tl','pt');url.searchParams.set('dt','t');url.searchParams.set('q',text.slice(0,700));const response=await fetch(url,{next:{revalidate:21600},signal:AbortSignal.timeout(7000)});if(!response.ok)return text;const data=await response.json() as Array<Array<[string]>>;return data[0]?.map(part=>part[0]).join('')||text;}catch{return text;}}
function parseFeed(xml:string,base:string,fallbackSource:string):FeedItem[]{if(xml.length>2_000_000)return[];return[...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)].flatMap(match=>{const block=match[2];const title=readTag(block,'title');const rawLink=block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?\s*>/i)?.[1]||readTag(block,'link');let link='';try{const parsed=new URL(decode(rawLink),base);if(parsed.protocol==='https:')link=parsed.toString();}catch{/* invalid link */}if(!title||!link)return[];const description=(readTag(block,'description')||readTag(block,'summary')||readTag(block,'content')).replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,600);const rawDate=readTag(block,'pubDate')||readTag(block,'published')||readTag(block,'updated');const date=Date.parse(rawDate);return[{title,link,description,publishedAt:Number.isFinite(date)?new Date(date).toISOString():null,source:readTag(block,'source')||fallbackSource}];});}
async function searchBing(term: string): Promise<FeedItem[]> {
  const url = new URL('https://www.bing.com/news/search');
  url.searchParams.set('q', term);
  url.searchParams.set('format', 'rss');
  const response = await fetch(url, {
    headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
    next: { revalidate: 900 },
    signal: AbortSignal.timeout(9000),
  });
  if (!response.ok) throw new Error('Bing News RSS HTTP ' + response.status);
  return parseFeed(await response.text(), url.toString(), 'Bing News RSS').map((item) => ({
    title: item.title,
    link: item.link,
    description: item.description || '',
    publishedAt: item.publishedAt,
    source: item.source || 'Bing News RSS',
  }));
}
function relationFor(item:FeedItem,profile:AssetNewsProfile,symbol:string):{type:Relationship;score:number}|null{const text=item.title+' '+item.description;if(matches(text,symbol))return{type:'ticker',score:100};if(profile.aliases.some(term=>matches(text,term)))return{type:profile.isEtf?'fund':'company',score:95};if(profile.manager?.some(term=>matches(text,term)))return{type:'manager',score:72};if(profile.holdings?.some(term=>matches(text,term)))return{type:'holdings',score:62};if(profile.sector.some(term=>matches(text,term)))return{type:'sector',score:48};return null;}
const canonicalUrl=(value:string)=>{try{const url=new URL(value);url.hash='';for(const key of [...url.searchParams.keys()])if(/^utm_|^fbclid$|^gclid$/i.test(key))url.searchParams.delete(key);return url.toString().replace(/\/$/,'');}catch{return value;}};

export async function GET(request:NextRequest){
  const symbol=(request.nextUrl.searchParams.get('symbol')??'').trim().toUpperCase();
  if(!/^[A-Z0-9.^=-]{1,12}$/.test(symbol))return NextResponse.json({message:'Ticker inválido.'},{status:400});
  const catalogProfile=GLOBAL_EQUITY_NEWS_CATALOG[symbol];
  // Every catalog symbol gets a name + sector profile; specialized entries add fund manager/holdings metadata.
  const profile=PROFILES[symbol] ?? (catalogProfile
    ? {name:catalogProfile.name,aliases:[catalogProfile.name,symbol],sector:[catalogProfile.sector],manager:catalogProfile.manager,isEtf:catalogProfile.isEtf}
    : {name:symbol,aliases:[symbol],sector:[]});
  const profileConfigured=Boolean(PROFILES[symbol]||catalogProfile);
  const terms=[profile.name,...profile.aliases.slice(0,2),...(profile.manager??[]).slice(0,1),...profile.sector.slice(0,1)];
  const queries=[...new Set(terms)].slice(0,5);
  const jobs=[
    (async()=>{const url=new URL('https://feeds.finance.yahoo.com/rss/2.0/headline');url.searchParams.set('s',symbol);url.searchParams.set('region','US');url.searchParams.set('lang','en-US');const r=await fetch(url,{headers:{Accept:'application/rss+xml, application/xml, text/xml'},next:{revalidate:900},signal:AbortSignal.timeout(9000)});if(!r.ok)throw new Error('Yahoo RSS HTTP '+r.status);return parseFeed(await r.text(),url.toString(),'Yahoo Finance RSS');})(),
    searchBing(profile.name+' '+symbol),
    ...queries.map(async term=>{const url=new URL('https://news.google.com/rss/search');url.searchParams.set('q',term);url.searchParams.set('hl','en-US');url.searchParams.set('gl','US');url.searchParams.set('ceid','US:en');const r=await fetch(url,{headers:{Accept:'application/rss+xml, application/xml, text/xml'},next:{revalidate:900},signal:AbortSignal.timeout(9000)});if(!r.ok)throw new Error('Google News RSS HTTP '+r.status);return parseFeed(await r.text(),url.toString(),'Google News RSS');})
  ];
  const settled=await Promise.allSettled(jobs);const feeds=settled.flatMap(result=>result.status==='fulfilled'?result.value:[]);
  const seenUrls=new Set<string>();const seenTitles=new Set<string>();
  const ranked=feeds.flatMap(item=>{const relation=relationFor(item,profile,symbol);if(!relation)return[];const urlKey=canonicalUrl(item.link);const titleKey=normalize(item.title)+'|'+(item.publishedAt?.slice(0,10)??'undated');if(seenUrls.has(urlKey)||seenTitles.has(titleKey))return[];seenUrls.add(urlKey);seenTitles.add(titleKey);const timestamp=item.publishedAt?Date.parse(item.publishedAt):NaN;const recent=Number.isFinite(timestamp)&&timestamp>Date.now()-90*24*60*60*1000;return[{...item,relationshipType:relation.type,relevance:relation.score+(recent?5:0)}];}).sort((a,b)=>b.relevance-a.relevance||((Date.parse(b.publishedAt??'')||0)-(Date.parse(a.publishedAt??'')||0))).slice(0,18);
  const items=await Promise.all(ranked.map(async item=>{const[title,description]=await Promise.all([translate(item.title),translate(item.description)]);return{title,originalTitle:item.title,description,link:item.link,source:item.source,publishedAt:item.publishedAt,category:category(item.title+' '+item.description),language:title===item.title?'Original (tradução indisponível)':'Tradução automática PT-BR',relationshipType:item.relationshipType,relevance:item.relevance} satisfies NewsItem;}));
  const providerNames=jobs.map((_,index)=>index===0?'Yahoo Finance RSS':index===1?'Bing News RSS':'Google News RSS');
  const successful=[...new Set(settled.flatMap((result,index)=>result.status==='fulfilled'?[providerNames[index]]:[]))];
  const failures=settled.flatMap((result,index)=>result.status==='rejected'?[{provider:providerNames[index],message:result.reason instanceof Error?result.reason.message:'Falha na consulta'}]:[]);
  const note=items.length?'Notícias classificadas por relação com o ativo. Conteúdo de gestora, empresas da carteira e setor não representa comunicado oficial do fundo. Verifique a fonte original.':profileConfigured?'As fontes consultadas não retornaram conteúdo que corresponda ao ativo, à gestora, às empresas relacionadas ou ao setor. Isso não comprova ausência de notícias; não foram criados resultados artificiais.':'Este ticker ainda não possui perfil editorial de empresa/ETF; foi feita busca pelo ticker nas fontes RSS. A cobertura é limitada e nenhum resultado foi inventado.';
  const providerNote=failures.length?' Falha(s) de provedor: '+failures.map(item=>item.provider+' ('+item.message+')').join('; ')+'.':'';
  const payload={symbol,items,source:successful.join(' + ')||'Nenhuma fonte disponível',providers:{successful,failed:failures.length,failures},checkedAt:new Date().toISOString(),coverage:items.length?'results':profileConfigured?'no_matching_results':'ticker_only_no_results',profileConfigured,recentCount:items.filter(item=>item.publishedAt&&Date.parse(item.publishedAt)>Date.now()-30*24*60*60*1000).length,note:note+providerNote};
  if(!successful.length)return NextResponse.json({...payload,message:'Todos os provedores de notícias falharam nesta consulta.'},{status:503,headers:{'Cache-Control':'no-store'}});
  return NextResponse.json(payload,{headers:{'Cache-Control':'public, s-maxage=900, stale-while-revalidate=1800'}});
}
