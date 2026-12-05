import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type NewsItem = { title: string; originalTitle: string; description: string; link: string; source: string; publishedAt: string | null; category: string; language: string };
const decode = (value: string) => value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').trim();
const tag = (xml: string, name: string) => decode(xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1] ?? '');
const COMPANY_TERMS: Record<string, string[]> = {
  NVDA:['nvidia'], MSFT:['microsoft'], AAPL:['apple'], AMZN:['amazon'], GOOGL:['alphabet','google'],
  META:['meta platforms','facebook','instagram'], TSLA:['tesla'], AMD:['advanced micro devices','amd'],
  AVGO:['broadcom'], INTC:['intel'], PLTR:['palantir'], MU:['micron'], QCOM:['qualcomm'],
  TSM:['tsmc','taiwan semiconductor'], JPM:['jpmorgan','jp morgan'], V:['visa'], MA:['mastercard'],
  WMT:['walmart'], COST:['costco'], ORCL:['oracle'], CRM:['salesforce'], NFLX:['netflix'],
  PANW:['palo alto networks'], CRWD:['crowdstrike'], IHAK:['ishares cybersecurity','cybersecurity etf'],
  SMH:['vaneck semiconductor','semiconductor etf'], 'SHOP.TO':['shopify'], 'RY.TO':['royal bank of canada'],
  'TD.TO':['toronto-dominion','td bank'], 'ENB.TO':['enbridge'], 'AZN.L':['astrazeneca'],
  'SHEL.L':['shell'], 'HSBA.L':['hsbc'], 'ULVR.L':['unilever'], 'SAP.DE':['sap'],
  'SIE.DE':['siemens'], 'ALV.DE':['allianz'], 'MC.PA':['lvmh'], 'OR.PA':['loreal',"l'oreal"],
  'TTE.PA':['totalenergies'], '7203.T':['toyota'], '6758.T':['sony'], '9984.T':['softbank'],
  '0700.HK':['tencent'], '9988.HK':['alibaba'], '2330.TW':['tsmc','taiwan semiconductor'],
  '2454.TW':['mediatek'], 'BHP.AX':['bhp'], 'CBA.AX':['commonwealth bank'], 'CSL.AX':['csl limited'],
  'AMXL.MX':['america movil','américa móvil'], 'WALMEX.MX':['walmart de mexico','walmart de méxico'],
  '005930.KS':['samsung electronics','samsung'], '000660.KS':['sk hynix'],
  'ASML.AS':['asml'], '600519.SS':['kweichow moutai','moutai'], '601318.SS':['ping an insurance'],
};
const category = (text: string) => {
  const value = text.toLowerCase();
  if (/dividend|payout|distribution/.test(value)) return 'Dividendos';
  if (/earnings|revenue|quarter|profit|results/.test(value)) return 'Resultados financeiros';
  if (/artificial intelligence|\bai\b|chip|semiconductor/.test(value)) return 'IA e tecnologia';
  if (/acquisition|merger|deal|buyout/.test(value)) return 'Aquisições e fusões';
  if (/lawsuit|regulat|investigation|risk|recall/.test(value)) return 'Riscos e regulação';
  if (/product|launch|innovation/.test(value)) return 'Produtos e inovação';
  return 'Mercado e empresa';
};
async function translate(text: string) {
  if (!text) return text;
  try {
    const url = new URL('https://translate.googleapis.com/translate_a/single');
    url.searchParams.set('client','gtx'); url.searchParams.set('sl','auto'); url.searchParams.set('tl','pt'); url.searchParams.set('dt','t'); url.searchParams.set('q',text.slice(0,700));
    const response = await fetch(url, { next: { revalidate: 21600 }, signal: AbortSignal.timeout(7000) });
    if (!response.ok) return text;
    const data = await response.json() as Array<Array<[string]>>;
    const translated = data[0]?.map((part) => part[0]).join('');
    return translated || text;
  } catch { return text; }
}

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9.^=-]{1,12}$/.test(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
  try {
    const url = new URL('https://feeds.finance.yahoo.com/rss/2.0/headline');
    url.searchParams.set('s', symbol); url.searchParams.set('region','US'); url.searchParams.set('lang','en-US');
    const response = await fetch(url, { headers: { Accept: 'application/rss+xml, application/xml, text/xml' }, next: { revalidate: 900 }, signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error(`Feed de notícias respondeu HTTP ${response.status}`);
    const xml = await response.text();
    const terms = [...(COMPANY_TERMS[symbol] ?? []), ...(symbol.includes('.') ? [] : [symbol.toLowerCase()])].filter((term) => term.length >= 3);
    const entries = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0,30).map((match) => {
      const item = match[1];
      const originalTitle = tag(item,'title');
      const link = tag(item,'link');
      const description = tag(item,'description').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').slice(0,600);
      const published = Date.parse(tag(item,'pubDate'));
      let source = tag(item,'source') || 'Yahoo Finance · agregador';
      try { source = new URL(link).hostname.replace(/^www\./,''); } catch { /* keep provider */ }
      return { originalTitle, link, description, publishedAt: Number.isFinite(published) ? new Date(published).toISOString() : null, source };
    }).filter((item) => item.originalTitle && item.link && terms.some((term) => (item.originalTitle + ' ' + item.description).toLowerCase().includes(term.toLowerCase()))).slice(0,12);
    const translated = await Promise.all(entries.map(async (item) => {
      const [title, description] = await Promise.all([translate(item.originalTitle), translate(item.description)]);
      return { title, originalTitle: item.originalTitle, description, link: item.link, source: item.source, publishedAt: item.publishedAt, category: category(item.originalTitle + ' ' + item.description), language: title === item.originalTitle ? 'Original (tradução indisponível)' : 'Tradução automática PT-BR' } satisfies NewsItem;
    }));
    return NextResponse.json({ symbol, items: translated, source: 'Yahoo Finance RSS', sourceUrl: 'https://finance.yahoo.com/', checkedAt: new Date().toISOString(), note: 'Títulos e resumos podem receber tradução automática. São exibidas apenas publicações cujo título ou resumo menciona o ticker ou o nome conhecido da empresa; isso pode excluir notícias relevantes que não citem esses termos. Confira a publicação original antes de tomar decisões.' }, { headers: { 'Cache-Control': 'public, s-maxage=900, stale-while-revalidate=1800' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : 'Não foi possível consultar notícias.' }, { status: 502 });
  }
}
