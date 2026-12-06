import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type CatalogAsset = { symbol:string; name:string; sector:string; exchange:string; country:string; currency:string; instrumentType?:string; underlyingSymbol?:string; ratio?:string };

const UNIVERSE: CatalogAsset[] = [
  { symbol: 'NVDA', name: 'NVIDIA', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'MSFT', name: 'Microsoft', sector: 'Software e nuvem', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'AAPL', name: 'Apple', sector: 'Tecnologia e consumo', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'AMZN', name: 'Amazon', sector: 'Comércio e nuvem', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'GOOGL', name: 'Alphabet', sector: 'Internet e publicidade', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'META', name: 'Meta Platforms', sector: 'Internet e publicidade', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'TSLA', name: 'Tesla', sector: 'Automóveis e energia', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'AMD', name: 'Advanced Micro Devices', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'AVGO', name: 'Broadcom', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'INTC', name: 'Intel', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'PLTR', name: 'Palantir Technologies', sector: 'Software e IA', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'MU', name: 'Micron Technology', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'QCOM', name: 'Qualcomm', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'TSM', name: 'Taiwan Semiconductor ADR', sector: 'Semicondutores', exchange: 'NYSE', country: 'Taiwan · ADR nos EUA', currency: 'USD' },
  { symbol: 'JPM', name: 'JPMorgan Chase', sector: 'Financeiro', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'V', name: 'Visa', sector: 'Financeiro', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'MA', name: 'Mastercard', sector: 'Financeiro', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'WMT', name: 'Walmart', sector: 'Consumo', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'COST', name: 'Costco', sector: 'Consumo', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'ORCL', name: 'Oracle', sector: 'Software e nuvem', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'CRM', name: 'Salesforce', sector: 'Software e nuvem', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'NFLX', name: 'Netflix', sector: 'Mídia e entretenimento', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'PANW', name: 'Palo Alto Networks', sector: 'Cibersegurança', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'CRWD', name: 'CrowdStrike', sector: 'Cibersegurança', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD' },
  { symbol: 'IHAK', name: 'iShares Cybersecurity and Tech ETF', sector: 'Cibersegurança', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'BIHA39', name: 'iShares Cybersecurity and Tech ETF · BDR', sector: 'Cibersegurança', exchange: 'B3', country: 'Brasil · exposição global', currency: 'BRL', instrumentType: 'BDR de ETF', underlyingSymbol: 'IHAK', ratio: '1 BDR representa 1/3 de cota do ETF' },
  { symbol: 'BBUG39', name: 'Global X Cybersecurity ETF · BDR', sector: 'Cibersegurança', exchange: 'B3', country: 'Brasil · exposição global', currency: 'BRL', instrumentType: 'BDR de ETF' },
  { symbol: 'BAIQ39', name: 'Global X Artificial Intelligence & Technology ETF · BDR', sector: 'Inteligência artificial', exchange: 'B3', country: 'Brasil · exposição global', currency: 'BRL', instrumentType: 'BDR de ETF' },
  { symbol: 'BARY39', name: 'iShares Future AI & Tech ETF · BDR', sector: 'Inteligência artificial', exchange: 'B3', country: 'Brasil · exposição global', currency: 'BRL', instrumentType: 'BDR de ETF' },
  { symbol: 'BIET39', name: 'iShares Expanded Tech-Software Sector ETF · BDR', sector: 'Software e tecnologia', exchange: 'B3', country: 'Brasil · exposição global', currency: 'BRL', instrumentType: 'BDR de ETF' },
  { symbol: 'BCIR39', name: 'First Trust Nasdaq Cybersecurity ETF · BDR', sector: 'Cibersegurança', exchange: 'B3', country: 'Brasil · exposição global', currency: 'BRL', instrumentType: 'BDR de ETF' },
  { symbol: 'BGNO39', name: 'Global X Genomics & Biotechnology ETF · BDR', sector: 'Saúde e biotecnologia', exchange: 'B3', country: 'Brasil · exposição global', currency: 'BRL', instrumentType: 'BDR de ETF' },
  { symbol: 'BGRI39', name: 'First Trust Nasdaq CleanEdge Smart Grid Infrastructure ETF · BDR', sector: 'Infraestrutura e energia', exchange: 'B3', country: 'Brasil · exposição global', currency: 'BRL', instrumentType: 'BDR de ETF' },
  { symbol: 'SMH', name: 'VanEck Semiconductor ETF', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'SHOP.TO', name: 'Shopify', sector: 'Software e comércio', exchange: 'Toronto Stock Exchange', country: 'Canadá', currency: 'CAD' },
  { symbol: 'RY.TO', name: 'Royal Bank of Canada', sector: 'Financeiro', exchange: 'Toronto Stock Exchange', country: 'Canadá', currency: 'CAD' },
  { symbol: 'TD.TO', name: 'Toronto-Dominion Bank', sector: 'Financeiro', exchange: 'Toronto Stock Exchange', country: 'Canadá', currency: 'CAD' },
  { symbol: 'ENB.TO', name: 'Enbridge', sector: 'Energia e infraestrutura', exchange: 'Toronto Stock Exchange', country: 'Canadá', currency: 'CAD' },
  { symbol: 'AZN.L', name: 'AstraZeneca', sector: 'Saúde e biotecnologia', exchange: 'London Stock Exchange', country: 'Reino Unido', currency: 'GBP' },
  { symbol: 'SHEL.L', name: 'Shell', sector: 'Energia', exchange: 'London Stock Exchange', country: 'Reino Unido', currency: 'GBP' },
  { symbol: 'HSBA.L', name: 'HSBC Holdings', sector: 'Financeiro', exchange: 'London Stock Exchange', country: 'Reino Unido', currency: 'GBP' },
  { symbol: 'ULVR.L', name: 'Unilever', sector: 'Consumo', exchange: 'London Stock Exchange', country: 'Reino Unido', currency: 'GBP' },
  { symbol: 'SAP.DE', name: 'SAP', sector: 'Software e nuvem', exchange: 'Frankfurt/Xetra', country: 'Alemanha', currency: 'EUR' },
  { symbol: 'SIE.DE', name: 'Siemens', sector: 'Indústria', exchange: 'Frankfurt/Xetra', country: 'Alemanha', currency: 'EUR' },
  { symbol: 'ALV.DE', name: 'Allianz', sector: 'Financeiro', exchange: 'Frankfurt/Xetra', country: 'Alemanha', currency: 'EUR' },
  { symbol: 'MC.PA', name: 'LVMH', sector: 'Consumo de luxo', exchange: 'Euronext Paris', country: 'França', currency: 'EUR' },
  { symbol: 'OR.PA', name: "L'Oréal", sector: 'Consumo', exchange: 'Euronext Paris', country: 'França', currency: 'EUR' },
  { symbol: 'TTE.PA', name: 'TotalEnergies', sector: 'Energia', exchange: 'Euronext Paris', country: 'França', currency: 'EUR' },
  { symbol: '7203.T', name: 'Toyota Motor', sector: 'Automóveis', exchange: 'Tokyo Stock Exchange', country: 'Japão', currency: 'JPY' },
  { symbol: '6758.T', name: 'Sony Group', sector: 'Tecnologia e entretenimento', exchange: 'Tokyo Stock Exchange', country: 'Japão', currency: 'JPY' },
  { symbol: '9984.T', name: 'SoftBank Group', sector: 'Tecnologia e investimentos', exchange: 'Tokyo Stock Exchange', country: 'Japão', currency: 'JPY' },
  { symbol: '0700.HK', name: 'Tencent', sector: 'Tecnologia e internet', exchange: 'Hong Kong Stock Exchange', country: 'Hong Kong', currency: 'HKD' },
  { symbol: '9988.HK', name: 'Alibaba Group', sector: 'Comércio e nuvem', exchange: 'Hong Kong Stock Exchange', country: 'Hong Kong', currency: 'HKD' },
  { symbol: '0005.HK', name: 'HSBC Holdings', sector: 'Financeiro', exchange: 'Hong Kong Stock Exchange', country: 'Hong Kong', currency: 'HKD' },
  { symbol: '2330.TW', name: 'Taiwan Semiconductor Manufacturing', sector: 'Semicondutores', exchange: 'Taiwan Stock Exchange', country: 'Taiwan', currency: 'TWD' },
  { symbol: '2454.TW', name: 'MediaTek', sector: 'Semicondutores', exchange: 'Taiwan Stock Exchange', country: 'Taiwan', currency: 'TWD' },
  { symbol: 'BHP.AX', name: 'BHP Group', sector: 'Mineração e materiais', exchange: 'Australian Securities Exchange', country: 'Austrália', currency: 'AUD' },
  { symbol: 'CBA.AX', name: 'Commonwealth Bank', sector: 'Financeiro', exchange: 'Australian Securities Exchange', country: 'Austrália', currency: 'AUD' },
  { symbol: 'CSL.AX', name: 'CSL Limited', sector: 'Saúde e biotecnologia', exchange: 'Australian Securities Exchange', country: 'Austrália', currency: 'AUD' },
  { symbol: 'AMXL.MX', name: 'América Móvil', sector: 'Telecomunicações', exchange: 'Bolsa Mexicana de Valores', country: 'México', currency: 'MXN' },
  { symbol: 'WALMEX.MX', name: 'Walmart de México', sector: 'Consumo', exchange: 'Bolsa Mexicana de Valores', country: 'México', currency: 'MXN' },
  { symbol: '005930.KS', name: 'Samsung Electronics', sector: 'Tecnologia e semicondutores', exchange: 'Korea Exchange', country: 'Coreia do Sul', currency: 'KRW' },
  { symbol: '000660.KS', name: 'SK Hynix', sector: 'Semicondutores', exchange: 'Korea Exchange', country: 'Coreia do Sul', currency: 'KRW' },
  { symbol: 'ASML.AS', name: 'ASML Holding', sector: 'Semicondutores', exchange: 'Euronext Amsterdam', country: 'Países Baixos', currency: 'EUR' },
  { symbol: '600519.SS', name: 'Kweichow Moutai', sector: 'Consumo', exchange: 'Shanghai Stock Exchange', country: 'China', currency: 'CNY' },
  { symbol: '601318.SS', name: 'Ping An Insurance', sector: 'Financeiro', exchange: 'Shanghai Stock Exchange', country: 'China', currency: 'CNY' },
  { symbol: 'NET', name: 'Cloudflare', sector: 'Cibersegurança e nuvem', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'ZS', name: 'Zscaler', sector: 'Cibersegurança', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'FTNT', name: 'Fortinet', sector: 'Cibersegurança', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'OKTA', name: 'Okta', sector: 'Cibersegurança', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'DDOG', name: 'Datadog', sector: 'Software e nuvem', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'SNOW', name: 'Snowflake', sector: 'Software e nuvem', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'ARM', name: 'Arm Holdings ADR', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Reino Unido · ADR nos EUA', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'ADBE', name: 'Adobe', sector: 'Software', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'NOW', name: 'ServiceNow', sector: 'Software', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'IBM', name: 'IBM', sector: 'Tecnologia e consultoria', exchange: 'NYSE', country: 'Estados Unidos', currency: 'USD', instrumentType: 'Ação/ADR' },
  { symbol: 'QQQ', name: 'Invesco QQQ Trust', sector: 'Índices e tecnologia', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'QQQM', name: 'Invesco NASDAQ 100 ETF', sector: 'Índices e tecnologia', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'VOO', name: 'Vanguard S&P 500 ETF', sector: 'Índices amplos', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'IVV', name: 'iShares Core S&P 500 ETF', sector: 'Índices amplos', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'SPY', name: 'SPDR S&P 500 ETF Trust', sector: 'Índices amplos', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'SCHD', name: 'Schwab US Dividend Equity ETF', sector: 'Dividendos', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'SOXX', name: 'iShares Semiconductor ETF', sector: 'Semicondutores', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'QTUM', name: 'Defiance Quantum ETF', sector: 'Computação quântica', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'BOTZ', name: 'Global X Robotics & Artificial Intelligence ETF', sector: 'Robótica e IA', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'CIBR', name: 'First Trust NASDAQ Cybersecurity ETF', sector: 'Cibersegurança', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'BUG', name: 'Global X Cybersecurity ETF', sector: 'Cibersegurança', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'AIQ', name: 'Global X Artificial Intelligence & Technology ETF', sector: 'Inteligência artificial', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'ARKK', name: 'ARK Innovation ETF', sector: 'Inovação e crescimento', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'ARKQ', name: 'ARK Autonomous Technology & Robotics ETF', sector: 'Robótica e automação', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'ARKG', name: 'ARK Genomic Revolution ETF', sector: 'Biotecnologia', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'XBI', name: 'SPDR S&P Biotech ETF', sector: 'Biotecnologia', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'IBB', name: 'iShares Biotechnology ETF', sector: 'Biotecnologia', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'TAN', name: 'Invesco Solar ETF', sector: 'Energia limpa', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'ICLN', name: 'iShares Global Clean Energy ETF', sector: 'Energia limpa', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'URA', name: 'Global X Uranium ETF', sector: 'Energia e urânio', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'VTI', name: 'Vanguard Total Stock Market ETF', sector: 'Índices amplos', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'VXUS', name: 'Vanguard Total International Stock ETF', sector: 'Mercados internacionais', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'VEA', name: 'Vanguard FTSE Developed Markets ETF', sector: 'Mercados desenvolvidos', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'VWO', name: 'Vanguard FTSE Emerging Markets ETF', sector: 'Mercados emergentes', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'EEM', name: 'iShares MSCI Emerging Markets ETF', sector: 'Mercados emergentes', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'GLD', name: 'SPDR Gold Shares', sector: 'Ouro', exchange: 'NYSE Arca', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
  { symbol: 'TLT', name: 'iShares 20+ Year Treasury Bond ETF', sector: 'Renda fixa internacional', exchange: 'NASDAQ', country: 'Estados Unidos', currency: 'USD', instrumentType: 'ETF' },
];

const RANGES = new Set(['1mo', '3mo', '6mo', '1y', '5y', 'max']);
const safeNumber = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;

async function quote(symbol: string, range: string) {
  const providerSymbol = ['BIHA39','BBUG39','BAIQ39','BARY39','BIET39','BCIR39','BGNO39','BGRI39'].includes(symbol) ? symbol + '.SA' : symbol;
  const url = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(providerSymbol)}`);
  url.searchParams.set('range', range);
  url.searchParams.set('interval', '1d');
  const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 KryptonFinance/1.0' }, cache: 'no-store', signal: AbortSignal.timeout(9000) });
  if (!response.ok) throw new Error(`Provedor respondeu HTTP ${response.status}`);
  const payload = await response.json() as { chart?: { error?: { description?: string } | null; result?: Array<{ meta?: Record<string, unknown>; timestamp?: number[]; indicators?: { quote?: Array<{ close?: Array<number | null>; volume?: Array<number | null> }> } }> | null } };
  if (payload.chart?.error) throw new Error(payload.chart.error.description ?? 'Ativo indisponível no provedor.');
  const result = payload.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta) throw new Error('O provedor não retornou dados para este ticker.');
  const closes = result?.indicators?.quote?.[0]?.close ?? [];
  const volumes = result?.indicators?.quote?.[0]?.volume ?? [];
  const timestamps = result?.timestamp ?? [];
  const points = timestamps.flatMap((timestamp, index) => {
    const close = safeNumber(closes[index]);
    return close === null || close <= 0 ? [] : [{ date: new Date(timestamp * 1000).toISOString(), close, volume: safeNumber(volumes[index]) }];
  });
  const price = safeNumber(meta.regularMarketPrice) ?? points.at(-1)?.close ?? null;
  if (price === null) throw new Error('Cotação indisponível para este ativo.');
  const previousClose = points.length > 1 ? points.at(-2)?.close ?? null : safeNumber(meta.previousClose);
  const change = previousClose && previousClose > 0 ? ((price - previousClose) / previousClose) * 100 : null;
  return {
    symbol, name: String(meta.longName ?? meta.shortName ?? symbol), price,
    currency: String(meta.currency ?? 'USD'), exchange: String(meta.fullExchangeName ?? meta.exchangeName ?? '—'),
    marketState: String(meta.marketState ?? 'UNKNOWN'), asOf: typeof meta.regularMarketTime === 'number' ? new Date(meta.regularMarketTime * 1000).toISOString() : points.at(-1)?.date ?? null,
    previousClose, changePercent: change, dayHigh: safeNumber(meta.regularMarketDayHigh), dayLow: safeNumber(meta.regularMarketDayLow),
    volume: safeNumber(meta.regularMarketVolume), fiftyTwoWeekHigh: safeNumber(meta.fiftyTwoWeekHigh), fiftyTwoWeekLow: safeNumber(meta.fiftyTwoWeekLow),
    points, source: 'Yahoo Finance Chart', sourceUrl: 'https://finance.yahoo.com/', quality: 'indicative',
    note: 'Cotação de referência de provedor externo. Pode ter atraso, restrições de cobertura ou indisponibilidade; não é preço executável.',
  };
}

export async function GET(request: NextRequest) {
  const symbolsParam = (request.nextUrl.searchParams.get('symbols') ?? '').trim().toUpperCase();
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const search = (request.nextUrl.searchParams.get('search') ?? '').trim().slice(0, 60).toLocaleLowerCase('pt-BR');
  const rangeParam = request.nextUrl.searchParams.get('range') ?? '3mo';
  const range = RANGES.has(rangeParam) ? rangeParam : '3mo';
  if (symbolsParam) {
    const symbols = [...new Set(symbolsParam.split(',').map((item) => item.trim()).filter(Boolean))];
    if (!symbols.length || symbols.length > 10 || symbols.some((item) => !/^[A-Z0-9.^=-]{1,12}$/.test(item))) return NextResponse.json({ message: 'Informe de 1 a 10 tickers válidos.' }, { status: 400 });
    const settled = await Promise.allSettled(symbols.map((item) => quote(item, range)));
    const data = settled.flatMap((item) => item.status === 'fulfilled' ? [item.value] : []);
    return NextResponse.json({ status: data.length ? 'ok' : 'unavailable', data, missingSymbols: symbols.filter((item) => !data.some((row) => row.symbol === item)), checkedAt: new Date().toISOString(), source: 'Yahoo Finance Chart · cotações de referência' }, { headers: { 'Cache-Control': 'no-store' } });
  }
  if (symbol) {
    if (!/^[A-Z0-9.^=-]{1,12}$/.test(symbol)) return NextResponse.json({ message: 'Ticker inválido.' }, { status: 400 });
    try {
      const data = await quote(symbol, range);
      return NextResponse.json({ status: 'ok', data, checkedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      return NextResponse.json({ status: 'unavailable', message: error instanceof Error ? error.message : 'Fonte indisponível.', checkedAt: new Date().toISOString() }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  const assets = UNIVERSE.filter((asset) => !search || [asset.symbol, asset.name, asset.sector, asset.country, asset.exchange].some((value) => value.toLocaleLowerCase('pt-BR').includes(search))).map((asset) => ({ ...asset, instrumentType: asset.instrumentType ?? (['IHAK', 'SMH'].includes(asset.symbol) ? 'ETF' : 'Ação/ADR'), catalogOrigin: asset.exchange === 'B3' ? 'B3 · catálogo público de BDRs de ETFs' : 'Krypton — curadoria própria', nubankAvailability: 'not_publicly_verified' }));
  return NextResponse.json({ status: 'ok', assets, count: assets.length, coverage: 'Catálogo internacional curado pelo Krypton. O Nubank confirma publicamente as categorias ações, BDRs e ETFs, mas não publica uma relação completa e atualizada de tickers por ativo; portanto, a disponibilidade individual no app não é presumida.', source: 'Catálogo curado Krypton; disponibilidade Nubank não verificada', checkedAt: new Date().toISOString() }, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } });
}
