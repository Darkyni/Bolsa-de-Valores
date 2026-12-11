import { NextRequest, NextResponse } from 'next/server';
import { calculateCryptoFundamentalScore } from '@/lib/quantitative/crypto-score';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const COINS: Record<string,string> = {
  BTC:'bitcoin', ETH:'ethereum', SOL:'solana', BNB:'binancecoin', XRP:'ripple',
  ADA:'cardano', DOGE:'dogecoin', AVAX:'avalanche-2', LINK:'chainlink',
  DOT:'polkadot', LTC:'litecoin', BCH:'bitcoin-cash', TRX:'tron',
  TON:'the-open-network', SHIB:'shiba-inu',
};

type MarketRow = {
  id: string; symbol: string; name: string; current_price: number | null;
  market_cap: number | null; total_volume: number | null;
  fully_diluted_valuation: number | null; circulating_supply: number | null;
  total_supply: number | null; max_supply: number | null;
  last_updated: string | null;
};
type MarketChart = { prices?: Array<[number,number]> };

function historyMetrics(prices: Array<[number,number]>, now = Date.now()) {
  const valid = prices.filter(row => Array.isArray(row) && Number.isFinite(row[0]) && Number.isFinite(row[1]) && row[1] > 0).sort((a,b)=>a[0]-b[0]);
  const recent = valid.filter(row => row[0] >= now - 30 * 86400_000);
  let volatility30dPct: number | null = null;
  if (recent.length >= 20) {
    const returns = recent.slice(1).flatMap((row,index) => {
      const prior = recent[index][1];
      return prior > 0 ? [Math.log(row[1] / prior)] : [];
    });
    if (returns.length >= 19) {
      const mean = returns.reduce((sum,value)=>sum+value,0)/returns.length;
      const variance = returns.reduce((sum,value)=>sum+(value-mean)**2,0)/(returns.length-1);
      volatility30dPct = Math.sqrt(variance * 365) * 100;
    }
  }
  const spanDays = valid.length > 1 ? (valid.at(-1)![0] - valid[0][0]) / 86400_000 : 0;
  let maxDrawdown365dPct: number | null = null;
  if (spanDays >= 300) {
    let peak = 0, maxDrawdown = 0;
    for (const [,price] of valid) {
      peak = Math.max(peak,price);
      if (peak > 0) maxDrawdown = Math.max(maxDrawdown,(peak-price)/peak*100);
    }
    maxDrawdown365dPct = maxDrawdown;
  }
  return { volatility30dPct, maxDrawdown365dPct, historyPoints: valid.length, historySpanDays: Math.round(spanDays) };
}

export async function GET(request: NextRequest) {
  const symbol = (request.nextUrl.searchParams.get('symbol') ?? '').trim().toUpperCase();
  const coinId = COINS[symbol];
  if (!coinId) return NextResponse.json({status:'unsupported_asset',message:'Ativo fora do universo inicial de criptoativos.'},{status:400});
  try {
    const marketUrl = new URL('https://api.coingecko.com/api/v3/coins/markets');
    marketUrl.searchParams.set('vs_currency','usd');
    marketUrl.searchParams.set('ids',coinId);
    marketUrl.searchParams.set('price_change_percentage','30d');
    const marketResponse = await fetch(marketUrl,{headers:{Accept:'application/json'},next:{revalidate:300},signal:AbortSignal.timeout(9000)});
    if (!marketResponse.ok) throw new Error('CoinGecko markets respondeu HTTP '+marketResponse.status);
    const rows = await marketResponse.json() as MarketRow[];
    const market = rows.find(row=>row.id===coinId);
    if (!market) return NextResponse.json({status:'data_unavailable',message:'A fonte não retornou dados de mercado para este criptoativo.'},{status:503});
    const chartUrl = new URL('https://api.coingecko.com/api/v3/coins/'+encodeURIComponent(coinId)+'/market_chart');
    chartUrl.searchParams.set('vs_currency','usd');
    chartUrl.searchParams.set('days','365');
    const chartResponse = await fetch(chartUrl,{headers:{Accept:'application/json'},next:{revalidate:1800},signal:AbortSignal.timeout(12000)});
    if (!chartResponse.ok) throw new Error('CoinGecko market_chart respondeu HTTP '+chartResponse.status);
    const chart = await chartResponse.json() as MarketChart;
    const history = historyMetrics(chart.prices ?? []);
    const supplyDenominator = market.max_supply && market.max_supply > 0 ? market.max_supply : market.total_supply;
    const circulatingSupplyPct = market.circulating_supply !== null && supplyDenominator !== null && supplyDenominator > 0
      ? market.circulating_supply / supplyDenominator * 100 : null;
    const asOf = market.last_updated ?? new Date().toISOString();
    const source = 'CoinGecko API · dados de mercado';
    const sourceUrl = 'https://www.coingecko.com/en/coins/'+coinId;
    const fundamentalScore = calculateCryptoFundamentalScore({
      source, sourceUrl, asOf,
      metrics: {
        marketCapUsd: market.market_cap,
        volume24hUsd: market.total_volume,
        fullyDilutedValuationUsd: market.fully_diluted_valuation,
        circulatingSupplyPct,
        volatility30dPct: history.volatility30dPct,
        maxDrawdown365dPct: history.maxDrawdown365dPct,
      },
    });
    return NextResponse.json({
      status:'ok', symbol, name:market.name, priceUsd:market.current_price,
      marketCapUsd:market.market_cap, volume24hUsd:market.total_volume,
      fullyDilutedValuationUsd:market.fully_diluted_valuation,
      circulatingSupplyPct, volatility30dPct:history.volatility30dPct,
      maxDrawdown365dPct:history.maxDrawdown365dPct,
      historyPoints:history.historyPoints, historySpanDays:history.historySpanDays,
      fundamentalScore, source, sourceUrl, asOf,
      limitations:[
        'Métricas on-chain de endereços ativos, transações, concentração de holders e atividade de desenvolvimento ainda não estão integradas.',
        'A oferta circulante é comparada à oferta máxima quando informada; caso contrário, à oferta total. Ativos sem denominador confiável não recebem esse fator.',
        'A volatilidade anualiza retornos diários observados em janela móvel de 30 dias; drawdown exige pelo menos 300 dias de histórico.',
        'A API pública pode limitar consultas e atrasar dados. Não é preço executável de exchange.',
      ],
    },{headers:{'Cache-Control':'public, s-maxage=300, stale-while-revalidate=900'}});
  } catch (error) {
    return NextResponse.json({status:'provider_unavailable',message:error instanceof Error?error.message:'Não foi possível consultar fundamentos do criptoativo.'},{status:502,headers:{'Cache-Control':'no-store'}});
  }
}
