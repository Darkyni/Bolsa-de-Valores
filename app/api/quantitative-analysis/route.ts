import { NextRequest, NextResponse } from 'next/server';
import { calculateQuantitativeAnalysis } from '@/lib/quantitative/analysis';
import { normalizeHistorySeries, type RawHistoryPoint } from '@/lib/market-data/normalize-history';
import { normalizeProviderCurrency, scaleProviderPrice } from '@/lib/market-data/currency-units';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const B3_BDRS = new Set(['BIHA39','BBUG39','BAIQ39','BARY39','BIET39','BCIR39','BGNO39','BGRI39']);
const finite = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;
type Series = { points: Array<{ date: string; close: number }>; currency: string; source: string; sourceUrl: string; methodology: string };

function timestampOf(value: unknown): number | null {
  if (typeof value === 'number' || (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value))) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) return null;
    return Math.floor(number > 1e12 ? number / 1000 : number);
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? Math.floor(parsed / 1000) : null;
  }
  return null;
}

async function fetchYahooSeries(symbol: string, range: '5y' | '1y' | '3mo', b3Listing = false): Promise<{ points: ReturnType<typeof normalizeHistorySeries>; currency: string; timezone: string }> {
  // Yahoo exige o sufixo .SA para a maior parte dos tickers negociados na B3.
  const isB3Ticker = /^[A-Z]{4}\d{1,2}$/.test(symbol);
  const providerSymbol = B3_BDRS.has(symbol) || b3Listing || isB3Ticker ? (symbol.endsWith('.SA') ? symbol : symbol + '.SA') : symbol;
  let response: Response | null = null;
  const providerErrors: string[] = [];
  for (const host of ['query1.finance.yahoo.com', 'query2.finance.yahoo.com']) {
    try {
      const url = new URL('https://' + host + '/v8/finance/chart/' + encodeURIComponent(providerSymbol));
      url.searchParams.set('range', range);
      url.searchParams.set('interval', '1d');
      url.searchParams.set('events', 'div,splits');
      url.searchParams.set('includeAdjustedClose', 'true');
      const candidate = await fetch(url, {
        headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' },
        cache: 'no-store',
        signal: AbortSignal.timeout(6000),
      });
      if (candidate.ok) { response = candidate; break; }
      providerErrors.push(host + ' HTTP ' + candidate.status);
    } catch (error) {
      providerErrors.push(host + ': ' + (error instanceof Error ? error.message : 'falha de rede'));
    }
  }
  if (!response) throw new Error('Yahoo Finance indisponível para ' + providerSymbol + ' (' + providerErrors.join('; ') + ').');
  const payload = await response.json() as {
    chart?: { error?: { description?: string } | null; result?: Array<{
      meta?: { currency?: string; exchangeTimezoneName?: string };
      timestamp?: number[];
      indicators?: { quote?: Array<{ open?: Array<number|null>; high?: Array<number|null>; low?: Array<number|null>; close?: Array<number|null>; volume?: Array<number|null> }>; adjclose?: Array<{ adjclose?: Array<number|null> }> };
    }> | null };
  };
  if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Yahoo Finance não retornou histórico.');
  const result = payload.chart?.result?.[0];
  if (!result?.timestamp?.length) throw new Error('Yahoo Finance não possui histórico suficiente para ' + symbol + '.');
  const quote = result.indicators?.quote?.[0];
  const adjusted = result.indicators?.adjclose?.[0]?.adjclose ?? [];
  const unit = normalizeProviderCurrency(result.meta?.currency);
  const raw: RawHistoryPoint[] = result.timestamp.map((timestamp, index) => ({
    timestamp,
    open: scaleProviderPrice(finite(quote?.open?.[index]), unit.priceScale),
    high: scaleProviderPrice(finite(quote?.high?.[index]), unit.priceScale),
    low: scaleProviderPrice(finite(quote?.low?.[index]), unit.priceScale),
    close: scaleProviderPrice(finite(quote?.close?.[index]), unit.priceScale),
    adjustedClose: scaleProviderPrice(finite(adjusted[index]), unit.priceScale),
    volume: finite(quote?.volume?.[index]),
  }));
  const points = normalizeHistorySeries(raw);
  if (points.length < 20) throw new Error('Histórico Yahoo insuficiente após validação para ' + symbol + '.');
  return { points, currency: unit.currency ?? 'USD', timezone: result.meta?.exchangeTimezoneName ?? 'UTC' };
}

async function fetchStooqSeries(symbol: string, suffix: 'br'|'us'): Promise<Series> {
  const clean = symbol.replace(/\.SA$/i, '').toLowerCase();
  const stooqSymbol = clean + '.' + suffix;
  const url = new URL('https://stooq.com/q/d/l/');
  url.searchParams.set('s', stooqSymbol);
  url.searchParams.set('i', 'd');
  const response = await fetch(url, {
    headers: { Accept: 'text/csv', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' },
    cache: 'no-store',
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error('Stooq respondeu HTTP ' + response.status);
  const csv = await response.text();
  const rows = csv.trim().split(/\r?\n/).slice(1);
  const points = rows.flatMap(row => {
    const columns = row.split(',');
    const date = columns[0];
    const close = Number(columns[4]);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(close) || close <= 0) return [];
    return [{ date, close }];
  }).sort((a,b)=>a.date.localeCompare(b.date));
  if (points.length < 20) throw new Error('Stooq não retornou 20 observações válidas para ' + stooqSymbol + '.');
  return {
    points,
    currency: suffix === 'br' ? 'BRL' : 'USD',
    source: 'Stooq · fonte alternativa',
    sourceUrl: 'https://stooq.com/q/?s=' + encodeURIComponent(stooqSymbol),
    methodology: 'Série histórica diária CSV da Stooq. Fonte alternativa gratuita; disponibilidade e cobertura variam por ativo. Fechamentos não devem ser tratados como cotações em tempo real.',
  };
}

async function fetchBrazilSeries(symbol: string, assetClass: 'equity'|'fii'): Promise<Series> {
  const days = 1825;
  const startDate = new Date(Date.now() - days * 86400_000).toISOString().slice(0, 10);
  const endDate = new Date().toISOString().slice(0, 10);
  const url = new URL(assetClass === 'fii' ? 'https://brapi.dev/api/v2/fii/historical' : 'https://brapi.dev/api/v2/stocks/historical');
  url.searchParams.set('symbols', symbol);
  url.searchParams.set('sortOrder', 'asc');
  if (assetClass === 'fii') {
    url.searchParams.set('startDate', startDate);
    url.searchParams.set('endDate', endDate);
  } else {
    url.searchParams.set('range', '5y');
    url.searchParams.set('interval', '1d');
  }
  const headers: Record<string,string> = { Accept: 'application/json' };
  if (process.env.BRAPI_API_KEY) headers.Authorization = 'Bearer ' + process.env.BRAPI_API_KEY;
  let brapiError = '';
  try {
    const response = await fetch(url, { headers, cache: 'no-store', signal: AbortSignal.timeout(4500) });
    if (!response.ok) throw new Error('brapi.dev respondeu HTTP ' + response.status);
    const payload = await response.json() as {
      results?: Array<{ symbol?: string; data?: { historicalDataPrice?: Array<Record<string,unknown>> }; historicalDataPrice?: Array<Record<string,unknown>> }>;
      fiis?: Array<{ symbol?: string; data?: { historicalDataPrice?: Array<Record<string,unknown>> }; historicalDataPrice?: Array<Record<string,unknown>> }>;
    };
    const item = (assetClass === 'fii' ? payload.fiis : payload.results)?.[0];
    const rows = item?.data?.historicalDataPrice ?? item?.historicalDataPrice ?? [];
    const raw: RawHistoryPoint[] = rows.flatMap(row => {
      const timestamp = timestampOf(row.date ?? row.timestamp);
      const close = finite(row.close);
      if (!timestamp || close === null) return [];
      return [{
        timestamp, close, adjustedClose: finite(row.adjustedClose),
        open: finite(row.open), high: finite(row.high), low: finite(row.low), volume: finite(row.volume),
      }];
    });
    const points = normalizeHistorySeries(raw);
    if (points.length >= 20) {
      return {
        points: points.map(point => ({ date: point.time.slice(0,10), close: point.adjustedClose ?? point.close })),
        currency: 'BRL', source: 'brapi.dev',
        sourceUrl: assetClass === 'fii' ? 'https://brapi.dev/docs/fiis/historico' : 'https://brapi.dev/docs/acoes/historico',
        methodology: 'Série histórica diária da brapi.dev em BRL. Usa fechamento ajustado quando fornecido pela fonte; observações duplicadas ou inconsistentes são descartadas.',
      };
    }
    brapiError = 'brapi.dev não retornou pelo menos 20 observações válidas.';
  } catch (error) {
    brapiError = error instanceof Error ? error.message : 'Falha na brapi.dev.';
  }
  try {
    const fallback = await fetchYahooSeries(symbol, '5y', true);
    return {
      points: fallback.points.map(point => ({ date: point.time.slice(0,10), close: point.adjustedClose ?? point.close })),
      currency: fallback.currency,
      source: 'Yahoo Finance Chart · fonte alternativa',
      sourceUrl: 'https://finance.yahoo.com/',
      methodology: 'Histórico diário obtido pelo endpoint público não oficial do Yahoo Finance após indisponibilidade da brapi.dev (' + brapiError + '). Usa fechamento ajustado quando disponível; a cotação pode atrasar e não é feed oficial da B3.',
    };
  } catch (yahooError) {
    try {
      const stooq = await fetchStooqSeries(symbol, 'br');
      return { ...stooq, methodology: stooq.methodology + ' brapi.dev: ' + brapiError + '. Yahoo Finance: ' + (yahooError instanceof Error ? yahooError.message : 'indisponível') + '.' };
    } catch (stooqError) {
      throw new Error('Nenhuma fonte gratuita retornou histórico para ' + symbol + '. brapi.dev: ' + brapiError + '. Yahoo Finance: ' + (yahooError instanceof Error ? yahooError.message : 'indisponível') + '. Stooq: ' + (stooqError instanceof Error ? stooqError.message : 'indisponível') + '.');
    }
  }
}

async function fetchBdrSeries(symbol: string): Promise<Series> {
  const endpoint = 'https://dadosb3.com/bdrs/' + encodeURIComponent(symbol) + '/precos';
  const headers: Record<string,string> = { Accept: 'application/json' };
  if (process.env.DADOS_B3_API_KEY) headers['X-API-Key'] = process.env.DADOS_B3_API_KEY;
  const response = await fetch(endpoint, { headers, cache: 'no-store', signal: AbortSignal.timeout(9000) });
  if (!response.ok) {
    const detail = response.status === 401 || response.status === 403
      ? 'Dados B3 exige DADOS_B3_API_KEY para a série completa; sem chave a fonte deve liberar ao menos os últimos 30 pregões.'
      : 'Dados B3 respondeu HTTP ' + response.status + '.';
    throw new Error('Histórico BDR indisponível para ' + symbol + '. ' + detail);
  }
  const payload = await response.json() as Record<string, unknown>;
  const rows = Array.isArray(payload.serie) ? payload.serie
    : Array.isArray(payload.series) ? payload.series
      : Array.isArray(payload.precos) ? payload.precos : [];
  const points = rows.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const row = item as Record<string, unknown>;
    const rawDate = row.data ?? row.date ?? row.dt_pregao ?? row.data_pregao ?? row.pregao;
    const parsedDate = typeof rawDate === 'string' && /^\\d{4}-\\d{2}-\\d{2}/.test(rawDate)
      ? rawDate.slice(0,10)
      : typeof rawDate === 'number' ? new Date(rawDate > 1e12 ? rawDate : rawDate * 1000).toISOString().slice(0,10)
        : typeof rawDate === 'string' && /^\\d+$/.test(rawDate) ? new Date(Number(rawDate) > 1e12 ? Number(rawDate) : Number(rawDate) * 1000).toISOString().slice(0,10) : null;
    const rawClose = row.fechamento ?? row.close ?? row.preco_fechamento ?? row.preco ?? row.pu_fechamento;
    const closeText = typeof rawClose === 'string' ? rawClose.trim().replace(/[R$\\s]/g,'') : '';
    const close = typeof rawClose === 'number' ? rawClose
      : closeText ? Number(closeText.includes(',') ? closeText.replace(/\\./g,'').replace(',','.') : closeText) : NaN;
    if (!parsedDate || !/^\\d{4}-\\d{2}-\\d{2}$/.test(parsedDate) || !Number.isFinite(close) || close <= 0) return [];
    return [{ date: parsedDate, close }];
  }).sort((a,b)=>a.date.localeCompare(b.date));
  if (points.length < 20) throw new Error('Dados B3 retornou apenas ' + points.length + ' pregões válidos para ' + symbol + '; são necessárias pelo menos 20 observações.');
  return {
    points,
    currency: 'BRL',
    source: 'Dados B3 · COTAHIST/B3',
    sourceUrl: 'https://dadosb3.com/bdrs/' + encodeURIComponent(symbol),
    methodology: 'Série diária do BDR negociado na B3, em reais, baseada no COTAHIST. Sem chave, a fonte limita a série aos últimos 30 pregões; com DADOS_B3_API_KEY gratuita, disponibiliza o histórico completo. Fechamentos não são ajustados por proventos.',
  };
}

async function fetchYahooFxSeries(base: string): Promise<{base:string;rates:Array<{date:string;rate:number}>;timezone:string}|null> {
  if (!/^[A-Z]{3}$/.test(base) || base === 'BRL') return null;
  const symbol = base + 'BRL=X';
  const url = new URL('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(symbol));
  url.searchParams.set('range','5y');
  url.searchParams.set('interval','1d');
  const response = await fetch(url,{headers:{Accept:'application/json','User-Agent':'Mozilla/5.0 KryptonFinance/1.0'},cache:'no-store',signal:AbortSignal.timeout(2500)});
  if (!response.ok) throw new Error('Yahoo FX respondeu HTTP ' + response.status);
  const payload = await response.json() as {chart?:{error?:{description?:string}|null;result?:Array<{meta?:{exchangeTimezoneName?:string};timestamp?:number[];indicators?:{quote?:Array<{close?:Array<number|null>}>}}> | null}};
  if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Yahoo FX indisponível.');
  const result=payload.chart?.result?.[0];
  if (!result?.timestamp?.length) throw new Error('Yahoo FX sem histórico para '+base+'/BRL.');
  const timezone=result.meta?.exchangeTimezoneName??'UTC';
  const rates=(result.timestamp).flatMap((timestamp,index)=>{
    const rate=result.indicators?.quote?.[0]?.close?.[index];
    if(!Number.isFinite(timestamp)||typeof rate!=='number'||!Number.isFinite(rate)||rate<=0)return [];
    const date=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(timestamp*1000));
    return [{date,rate}];
  }).sort((a,b)=>a.date.localeCompare(b.date));
  return rates.length>=20?{base,rates,timezone}:null;
}

async function convertGlobalSeriesToBrl(series: Awaited<ReturnType<typeof fetchYahooSeries>>, yahooFx: Awaited<ReturnType<typeof fetchYahooFxSeries>>): Promise<{ points: Array<{date:string;close:number}>; currency:string; fxNote:string }> {
  const base = series.currency;
  const native = series.points.map(point => ({
    date: new Intl.DateTimeFormat('en-CA',{timeZone:series.timezone,year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(point.timestamp * 1000)),
    close: point.adjustedClose ?? point.close,
  }));
  if (base === 'BRL') return { points: native, currency: 'BRL', fxNote: 'Ativo negociado em BRL; sem conversão cambial.' };
  if (yahooFx && yahooFx.base === base && yahooFx.rates.length) {
    let fxCursor=0; let latestFx: typeof yahooFx.rates[number] | null=null;
    const converted=native.map(point=>{
      while(fxCursor<yahooFx.rates.length&&yahooFx.rates[fxCursor].date<=point.date)latestFx=yahooFx.rates[fxCursor++];
      return latestFx?{date:point.date,close:point.close*latestFx.rate}:null;
    });
    if(converted.every((point):point is {date:string;close:number}=>point!==null)) return {points:converted,currency:'BRL',fxNote:'Fechamentos ajustados convertidos para BRL com série histórica diária '+base+'/BRL do Yahoo Finance. Câmbio indicativo, não executável.'};
  }
  const first = new Date(native[0].date + 'T00:00:00Z');
  first.setUTCDate(first.getUTCDate() - 7);
  const lastDate = native.at(-1)!.date;
  const ranges: Array<{from:string;to:string}> = [];
  let cursor = new Date(first);
  const end = new Date(lastDate + 'T00:00:00Z');
  while (cursor <= end) {
    const chunkEnd = new Date(cursor);
    chunkEnd.setUTCDate(chunkEnd.getUTCDate() + 330);
    if (chunkEnd > end) chunkEnd.setTime(end.getTime());
    ranges.push({from:cursor.toISOString().slice(0,10),to:chunkEnd.toISOString().slice(0,10)});
    cursor = new Date(chunkEnd);
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  try {
    const chunks = await Promise.all(ranges.map(async range => {
      const fxUrl = new URL('https://api.frankfurter.dev/v2/rates');
      fxUrl.searchParams.set('base', base);
      fxUrl.searchParams.set('quotes', 'BRL');
      fxUrl.searchParams.set('from', range.from);
      fxUrl.searchParams.set('to', range.to);
      const response = await fetch(fxUrl, {headers:{Accept:'application/json'},cache:'no-store',signal:AbortSignal.timeout(3500)});
      if (!response.ok) throw new Error('Frankfurter respondeu HTTP ' + response.status);
      return await response.json() as Array<{date:string;base:string;quote:string;rate:number}>;
    }));
    const rates = chunks.flat().filter(row=>row.base===base&&row.quote==='BRL'&&Number.isFinite(row.rate)&&row.rate>0).sort((a,b)=>a.date.localeCompare(b.date));
    let rateCursor=0;
    let latest: typeof rates[number] | null=null;
    const converted = native.map(point=>{
      while(rateCursor<rates.length&&rates[rateCursor].date<=point.date) latest=rates[rateCursor++];
      return latest ? {date:point.date,close:point.close*latest.rate} : null;
    });
    if (converted.every((point):point is {date:string;close:number}=>point!==null)) {
      return {points:converted,currency:'BRL',fxNote:'Fechamentos ajustados convertidos para BRL com taxas históricas diárias do Frankfurter em blocos de até 330 dias (último dia útil anterior quando necessário). Não representa câmbio executável.'};
    }
  } catch { /* Never substitute today's FX for missing historical rates. */ }
  return {points:native,currency:base,fxNote:'Conversão histórica para BRL indisponível em toda a janela; análise mantida na moeda original para evitar aplicar câmbio atual ao passado.'};
}

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const assetClass = request.nextUrl.searchParams.get('class') ?? 'global';
  const requestedCurrency = (request.nextUrl.searchParams.get('currency') ?? '').trim().toUpperCase();
  if (!/^[A-Z0-9.^=-]{1,15}$/.test(symbol) || !['global','equity','fii'].includes(assetClass)) {
    return NextResponse.json({status:'invalid_request',message:'Ticker ou classe inválidos.'},{status:400});
  }
  try {
    let points: Array<{date:string;close:number}>;
    let currency: string;
    let source: string;
    let sourceUrl: string;
    let methodology: string;
    if (assetClass === 'global') {
      if (B3_BDRS.has(symbol)) {
        const bdr = await fetchBdrSeries(symbol);
        points = bdr.points;
        currency = bdr.currency;
        source = bdr.source;
        sourceUrl = bdr.sourceUrl;
        methodology = bdr.methodology;
      } else {
      let series: Awaited<ReturnType<typeof fetchYahooSeries>> | null = null;
      let yahooError: unknown = null;
      try { series = await fetchYahooSeries(symbol,'5y'); } catch (error) { yahooError = error; }
      if (series) {
        const yahooFx = requestedCurrency && requestedCurrency !== 'BRL'
          ? await fetchYahooFxSeries(normalizeProviderCurrency(requestedCurrency).currency ?? requestedCurrency).catch(() => null)
          : null;
        const converted = await convertGlobalSeriesToBrl(series,yahooFx);
        points = converted.points;
        currency = converted.currency;
        source = 'Yahoo Finance Chart';
        sourceUrl = 'https://finance.yahoo.com/';
        methodology = 'Série diária normalizada de uma única fonte. ' + converted.fxNote + ' Usa fechamento ajustado quando disponível; lacunas de negociação não são preenchidas.';
      } else {
        const stooqSuffix = B3_BDRS.has(symbol) || /^[A-Z]{4}\d{1,2}$/.test(symbol) ? 'br' : 'us';
        const stooq = await fetchStooqSeries(symbol, stooqSuffix);
        points = stooq.points;
        currency = stooq.currency;
        source = stooq.source;
        sourceUrl = stooq.sourceUrl;
        methodology = stooq.methodology + ' Yahoo Finance: ' + (yahooError instanceof Error ? yahooError.message : 'indisponível') + '.';
      }
      }
    } else {
      const series = await fetchBrazilSeries(symbol,assetClass as 'equity'|'fii');
      points = series.points; currency=series.currency; source=series.source; sourceUrl=series.sourceUrl; methodology=series.methodology;
    }
    if (points.length < 20) {
      return NextResponse.json({status:'insufficient_data',symbol,message:'São necessárias pelo menos 20 observações válidas; a fonte retornou apenas '+points.length+'.',analysis:null},{headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=600'}});
    }
    const analysis=calculateQuantitativeAnalysis({symbol,points,source,sourceUrl,methodology});
    return NextResponse.json({status:'ok',analysis:{...analysis,analysisCurrency:currency}},{headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=600'}});
  } catch(error) {
    return NextResponse.json({status:'provider_unavailable',message:error instanceof Error?error.message:'Falha ao consultar fontes históricas.',analysis:null},{status:502,headers:{'Cache-Control':'no-store'}});
  }
}
