import { NextRequest, NextResponse } from 'next/server';
import { calculateFundamentalScore } from '@/lib/quantitative/fundamental-score';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const CIK: Record<string, string> = {
  NVDA: '0001045810', MSFT: '0000789019', AAPL: '0000320193', AMZN: '0001018724',
  GOOGL: '0001652044', META: '0001326801', TSLA: '0001318605', AMD: '0000002488',
  AVGO: '0001730168', INTC: '0000050863', PLTR: '0001321655', MU: '0000723125',
  QCOM: '0000804328', TSM: '0001046179',
};

type Fact = { fy?: number; form?: string; filed?: string; end?: string; start?: string; val?: number };
type CompanyFacts = { entityName?: string; facts?: Record<string, Record<string, { units?: Record<string, Fact[]> }>> };

const TAGS = {
  revenue: ['RevenueFromContractWithCustomerExcludingAssessedTax','Revenues','SalesRevenueNet','RevenueFromContractWithCustomerIncludingAssessedTax'],
  operatingIncome: ['OperatingIncomeLoss'],
  netIncome: ['NetIncomeLoss','ProfitLoss'],
  assets: ['Assets'],
  liabilities: ['Liabilities'],
  equity: ['StockholdersEquity','StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest'],
  operatingCashFlow: ['NetCashProvidedByUsedInOperatingActivities'],
  capex: ['PaymentsToAcquirePropertyPlantAndEquipment'],
  eps: ['EarningsPerShareDiluted','EarningsPerShareBasic'],
  dilutedShares: ['WeightedAverageNumberOfDilutedSharesOutstanding','WeightedAverageNumberOfSharesOutstandingBasic'],
};

function annualSeries(data: CompanyFacts, tags: string[], units: string[], instant = false) {
  const byYear = new Map<number, Fact>();
  for (const tag of tags) {
    const fact = data.facts?.['us-gaap']?.[tag] ?? data.facts?.['ifrs-full']?.[tag] ?? data.facts?.dei?.[tag];
    if (!fact?.units) continue;
    for (const unit of units) {
      const rows = fact.units[unit];
      if (!rows?.length) continue;
      const eligible = rows.filter((row) => {
        if (!row.end || !Number.isFinite(row.val) || !['10-K','20-F','40-F'].includes(row.form ?? '')) return false;
        if (instant) return !row.start;
        if (!row.start) return false;
        const days = (Date.parse(row.end) - Date.parse(row.start)) / 86400000;
        return days >= 300 && days <= 430;
      });
      for (const row of eligible.sort((a,b) => (b.filed ?? '').localeCompare(a.filed ?? ''))) {
        const year = Number(row.end?.slice(0,4));
        // Prefer the first standardized tag, but fill missing fiscal years from alternate tags.
        if (Number.isFinite(year) && !byYear.has(year)) byYear.set(year, row);
      }
    }
  }
  return [...byYear.entries()].sort((a,b)=>a[0]-b[0]).slice(-5).map(([year,row])=>({year,value:row.val as number,end:row.end as string,filed:row.filed ?? null}));
}

const latest = (rows: Array<{year:number;value:number}>) => rows.at(-1)?.value ?? null;
const valueAt = (rows: Array<{year:number;value:number}>, year: number | null) => year === null ? null : rows.find((row) => row.year === year)?.value ?? null;
const safe = (n: number | null) => n !== null && Number.isFinite(n) ? n : null;

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  if (!CIK[symbol]) return NextResponse.json({ message: 'Ticker fora do universo fundamentalista inicial.' }, { status: 400 });
  const contact = process.env.SEC_CONTACT_EMAIL?.trim();
  if (!contact || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) {
    return NextResponse.json({ message: 'Configure SEC_CONTACT_EMAIL nas variáveis de ambiente da Vercel para habilitar a consulta oficial de fundamentos.' }, { status: 503 });
  }

  try {
    const response = await fetch(`https://data.sec.gov/api/xbrl/companyfacts/CIK${CIK[symbol]}.json`, {
      headers: { Accept: 'application/json', 'User-Agent': `Krypton Investor/1.0 (${contact})`, 'Accept-Encoding': 'gzip, deflate' },
      next: { revalidate: 3600 }, signal: AbortSignal.timeout(18000),
    });
    if (!response.ok) throw new Error(`SEC EDGAR respondeu HTTP ${response.status}`);
    const company = await response.json() as CompanyFacts;
    const revenue = annualSeries(company,TAGS.revenue,['USD']);
    const operatingIncome = annualSeries(company,TAGS.operatingIncome,['USD']);
    const netIncome = annualSeries(company,TAGS.netIncome,['USD']);
    const assets = annualSeries(company,TAGS.assets,['USD'],true);
    const liabilities = annualSeries(company,TAGS.liabilities,['USD'],true);
    const equity = annualSeries(company,TAGS.equity,['USD'],true);
    const operatingCashFlow = annualSeries(company,TAGS.operatingCashFlow,['USD']);
    const capex = annualSeries(company,TAGS.capex,['USD']);
    const eps = annualSeries(company,TAGS.eps,['USD/shares']);
    const dilutedShares = annualSeries(company,TAGS.dilutedShares,['shares']);
    const sharesOutstanding = annualSeries(company,['EntityCommonStockSharesOutstanding'],['shares'],true);

    const yahooUrl = new URL(`https://query1.finance.yahoo.com/v8/finance/chart/${symbol}`);
    yahooUrl.searchParams.set('range','1d'); yahooUrl.searchParams.set('interval','1d');
    const quoteResponse = await fetch(yahooUrl,{headers:{Accept:'application/json','User-Agent':'Mozilla/5.0 KryptonFinance/1.0'},next:{revalidate:300},signal:AbortSignal.timeout(9000)});
    const quotePayload = quoteResponse.ok ? await quoteResponse.json() as {chart?:{result?:Array<{meta?:{regularMarketPrice?:number;currency?:string}}>} } : null;
    const price = quotePayload?.chart?.result?.[0]?.meta?.regularMarketPrice ?? null;
    const metricsYear = revenue.at(-1)?.year ?? null;
    const lastRevenue = latest(revenue);
    const priorRevenue = revenue.length > 1 ? revenue.at(-2)?.value ?? null : null;
    const lastOperatingIncome = valueAt(operatingIncome, metricsYear);
    const lastIncome = valueAt(netIncome, metricsYear);
    const lastOperatingCashFlow = valueAt(operatingCashFlow, metricsYear);
    const lastCapex = valueAt(capex, metricsYear);
    const lastEquity = valueAt(equity, metricsYear);
    const lastLiabilities = valueAt(liabilities, metricsYear);
    const lastEps = metricsYear === null ? null : eps.filter((row) => row.year <= metricsYear).at(-1)?.value ?? null;
    const shares = latest(sharesOutstanding);
    const marketCap = price !== null && shares !== null ? price * shares : null;
    const metrics = {
      revenueGrowth: priorRevenue !== null && priorRevenue !== 0 && lastRevenue !== null ? ((lastRevenue-priorRevenue)/Math.abs(priorRevenue))*100 : null,
      operatingMargin: lastRevenue !== null && lastRevenue !== 0 && lastOperatingIncome !== null ? (lastOperatingIncome/lastRevenue)*100 : null,
      netMargin: lastRevenue !== null && lastRevenue !== 0 && lastIncome !== null ? (lastIncome/lastRevenue)*100 : null,
      returnOnEquity: lastEquity !== null && lastEquity !== 0 && lastIncome !== null ? (lastIncome/lastEquity)*100 : null,
      debtToEquity: lastEquity !== null && lastEquity !== 0 && lastLiabilities !== null ? (lastLiabilities/lastEquity) : null,
      priceToEarnings: price!==null && lastEps!==null && lastEps>0 ? price/lastEps : null,
      priceToSales: marketCap!==null && lastRevenue!==null && lastRevenue>0 ? marketCap/lastRevenue : null,
      priceToBook: marketCap!==null && lastEquity!==null && lastEquity>0 ? marketCap/lastEquity : null,
      freeCashFlowMargin: lastRevenue !== null && lastRevenue !== 0 && lastOperatingCashFlow !== null && lastCapex !== null ? ((lastOperatingCashFlow - Math.abs(lastCapex)) / lastRevenue) * 100 : null,
    };
    const fundamentalScore = calculateFundamentalScore({
      assetClass: 'equity', source: 'SEC EDGAR Company Facts (XBRL)',
      asOf: revenue.at(-1)?.end ?? null,
      metrics: {
        revenueGrowthPct: metrics.revenueGrowth,
        operatingMarginPct: metrics.operatingMargin,
        netMarginPct: metrics.netMargin,
        returnOnEquityPct: metrics.returnOnEquity,
        freeCashFlowMarginPct: metrics.freeCashFlowMargin,
        priceToEarnings: metrics.priceToEarnings,
      },
    });
    return NextResponse.json({
      fundamentalScore,
      symbol, companyName: company.entityName ?? symbol, source: 'SEC EDGAR Company Facts (XBRL)',
      sourceUrl: `https://www.sec.gov/edgar/browse/?CIK=${CIK[symbol]}`,
      currency: 'USD', checkedAt: new Date().toISOString(), metricsYear, marketPrice: price,
      marketPriceSource: 'Yahoo Finance Chart · referência indicativa',
      metrics: Object.fromEntries(Object.entries(metrics).map(([key,value])=>[key,safe(value)])),
      annual: { revenue, operatingIncome, netIncome, assets, liabilities, equity, operatingCashFlow, capex, dilutedEps: eps, dilutedShares, sharesOutstanding },
      coverage: `Indicadores operacionais e de rentabilidade alinhados ao exercício fiscal comum ${metricsYear ?? 'não identificado'} quando os fatos permitem. O último exercício anual pode não representar o trimestre corrente; múltiplos usam preço indicativo e ações em circulação reportadas, quando disponíveis.`,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : 'Não foi possível consultar os dados da SEC.' }, { status: 502 });
  }
}
