export type PricePoint = { date: string; close: number };
export type QuantitativeAnalysis = {
  symbol: string;
  source: string;
  sourceUrl: string;
  methodology: string;
  asOf: string;
  observations: number;
  indicators: {
    sma: Record<string, number | null>;
    ema12: number | null;
    ema26: number | null;
    rsi14: number | null;
    macd: number | null;
    macdSignal: number | null;
    macdHistogram: number | null;
    bollinger: { middle: number | null; upper: number | null; lower: number | null; position: number | null };
  };
  risk: {
    annualizedVolatility: number | null;
    maxDrawdown: number | null;
    sharpe: number | null;
    sortino: number | null;
    historicalVaR95: number | null;
    historicalCVaR95: number | null;
  };
  trend: { direction: 'positive' | 'negative' | 'sideways' | 'insufficient'; slope: number | null; rSquared: number | null };
  scenarios: Array<{ horizon: string; days: number; p5: number; p25: number; median: number; p75: number; p95: number; probabilityOfLoss: number }>;
  dataScore: number | null;
  dataScoreReason: string;
  warnings: string[];
};

const mean = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const sampleStd = (values: number[]) => {
  if (values.length < 2) return null;
  const average = mean(values)!;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - average) ** 2, 0) / (values.length - 1));
};
const sma = (values: number[], period: number) => values.length < period ? null : mean(values.slice(-period));
const emaSeries = (values: number[], period: number) => {
  if (values.length < period) return null;
  const alpha = 2 / (period + 1);
  let current = mean(values.slice(0, period))!;
  for (let i = period; i < values.length; i++) current = values[i] * alpha + current * (1 - alpha);
  return current;
};
const percentile = (values: number[], p: number) => {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return null;
  const index = (sorted.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
};
const seededRandom = (seed: number) => {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
};
const hash = (value: string) => {
  let result = 2166136261;
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  return result >>> 0;
};

export function calculateQuantitativeAnalysis(input: {
  symbol: string;
  points: PricePoint[];
  source: string;
  sourceUrl: string;
  methodology: string;
  currentPrice?: number | null;
  simulations?: number;
}): QuantitativeAnalysis {
  const unique = new Map<string, number>();
  for (const point of input.points) {
    const close = Number(point.close);
    if (point.date && Number.isFinite(Date.parse(point.date)) && Number.isFinite(close) && close > 0) unique.set(point.date, close);
  }
  const series = [...unique.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const prices = series.map(([, close]) => close);
  const last = input.currentPrice && Number.isFinite(input.currentPrice) && input.currentPrice > 0 ? input.currentPrice : prices.at(-1) ?? null;
  const returns = prices.slice(1).flatMap((price, index) => {
    const previous = prices[index];
    return previous > 0 ? [Math.log(price / previous)] : [];
  });
  const dailyVol = sampleStd(returns);
  const annualizedVolatility = dailyVol === null ? null : dailyVol * Math.sqrt(252) * 100;
  const peakAndDrawdowns: number[] = [];
  let peak = 0;
  for (const price of prices) {
    peak = Math.max(peak, price);
    if (peak > 0) peakAndDrawdowns.push((price / peak) - 1);
  }
  const maxDrawdown = peakAndDrawdowns.length ? Math.min(...peakAndDrawdowns) * 100 : null;
  const arithmeticMean = mean(returns);
  const downsideDeviation = returns.length ? Math.sqrt(returns.reduce((sum, value) => sum + Math.min(value, 0) ** 2, 0) / returns.length) : null;
  const sharpe = arithmeticMean !== null && dailyVol && dailyVol > 0 ? (arithmeticMean / dailyVol) * Math.sqrt(252) : null;
  const sortino = arithmeticMean !== null && downsideDeviation && downsideDeviation > 0 ? (arithmeticMean / downsideDeviation) * Math.sqrt(252) : null;
  const losses = returns.map(value => -value);
  const historicalVaR95 = percentile(losses, 0.95);
  const tailLosses = losses.filter(value => historicalVaR95 !== null && value >= historicalVaR95);
  const historicalCVaR95 = mean(tailLosses);
  const trend = (() => {
    if (prices.length < 20) return { direction: 'insufficient' as const, slope: null, rSquared: null };
    const xMean = (prices.length - 1) / 2;
    const yMean = mean(prices)!;
    let numerator = 0; let denominator = 0;
    for (let i = 0; i < prices.length; i++) { numerator += (i - xMean) * (prices[i] - yMean); denominator += (i - xMean) ** 2; }
    const slope = denominator ? numerator / denominator : 0;
    const intercept = yMean - slope * xMean;
    const ssTotal = prices.reduce((sum, value) => sum + (value - yMean) ** 2, 0);
    const ssResidual = prices.reduce((sum, value, i) => sum + (value - (intercept + slope * i)) ** 2, 0);
    const rSquared = ssTotal > 0 ? Math.max(0, Math.min(1, 1 - ssResidual / ssTotal)) : 0;
    return { direction: slope / Math.max(yMean, 1e-12) > 0.0002 ? 'positive' as const : slope / Math.max(yMean, 1e-12) < -0.0002 ? 'negative' as const : 'sideways' as const, slope, rSquared };
  })();
  const ema12 = emaSeries(prices, 12);
  const ema26 = emaSeries(prices, 26);
  const macdSeries: number[] = [];
  if (prices.length >= 26) {
    let fast = mean(prices.slice(0, 12))!;
    let slow = mean(prices.slice(0, 26))!;
    for (let i = 12; i < 26; i++) fast = prices[i] * (2 / 13) + fast * (11 / 13);
    macdSeries.push(fast - slow);
    for (let i = 26; i < prices.length; i++) {
      fast = prices[i] * (2 / 13) + fast * (11 / 13);
      slow = prices[i] * (2 / 27) + slow * (25 / 27);
      macdSeries.push(fast - slow);
    }
  }
  const macd = ema12 !== null && ema26 !== null ? ema12 - ema26 : null;
  const macdSignal = macdSeries.length >= 9 ? emaSeries(macdSeries, 9) : null;
  const rsi14 = (() => {
    if (prices.length < 15) return null;
    const deltas = prices.slice(1).map((value, i) => value - prices[i]);
    let averageGain = mean(deltas.slice(0, 14).map(value => Math.max(value, 0))) ?? 0;
    let averageLoss = mean(deltas.slice(0, 14).map(value => Math.max(-value, 0))) ?? 0;
    for (let i = 14; i < deltas.length; i++) {
      averageGain = (averageGain * 13 + Math.max(deltas[i], 0)) / 14;
      averageLoss = (averageLoss * 13 + Math.max(-deltas[i], 0)) / 14;
    }
    if (averageLoss === 0) return averageGain === 0 ? 50 : 100;
    return 100 - (100 / (1 + averageGain / averageLoss));
  })();
  const middle = sma(prices, 20);
  const deviation = prices.length >= 20 ? sampleStd(prices.slice(-20)) : null;
  const upper = middle !== null && deviation !== null ? middle + 2 * deviation : null;
  const lower = middle !== null && deviation !== null ? middle - 2 * deviation : null;
  const bollingerPosition = last !== null && upper !== null && lower !== null && upper !== lower ? (last - lower) / (upper - lower) : null;
  const horizons = [{ days: 21, horizon: '1 mês', minimumObservations: 30 }, { days: 63, horizon: '3 meses', minimumObservations: 63 }, { days: 126, horizon: '6 meses', minimumObservations: 126 }, { days: 252, horizon: '1 ano', minimumObservations: 252 }, { days: 756, horizon: '3 anos', minimumObservations: 504 }, { days: 1260, horizon: '5 anos', minimumObservations: 756 }];
  const scenarios: QuantitativeAnalysis['scenarios'] = [];
  const simulations = Math.max(1000, Math.min(10000, input.simulations ?? 5000));
  if (last !== null && returns.length >= 30 && dailyVol !== null && arithmeticMean !== null) {
    const random = seededRandom(hash(input.symbol + series.at(-1)?.[0] + prices.length));
    const checkpoints = new Set(horizons.map(item => item.days));
    const paths = new Map<number, number[]>();
    for (const item of horizons) if (prices.length >= item.minimumObservations) paths.set(item.days, []);
    const maxHorizon = Math.max(...paths.keys());
    for (let path = 0; path < simulations; path++) {
      let value = last;
      for (let day = 1; day <= maxHorizon; day++) {
        const u1 = Math.max(random(), 1e-12);
        const u2 = random();
        const normal = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
        value *= Math.exp(arithmeticMean + dailyVol * normal);
        if (checkpoints.has(day) && paths.has(day)) paths.get(day)!.push(value);
      }
    }
    for (const item of horizons) {
      if (!paths.has(item.days)) continue;
      const values = paths.get(item.days)!;
      scenarios.push({ horizon: item.horizon, days: item.days, p5: percentile(values, .05)!, p25: percentile(values, .25)!, median: percentile(values, .5)!, p75: percentile(values, .75)!, p95: percentile(values, .95)!, probabilityOfLoss: values.filter(value => value < last).length / values.length * 100 });
    }
  }
  const warnings: string[] = [];
  // A transparent technical score can be computed from the price history alone.
  // It is deliberately not presented as a fundamental/valuation score.
  const scoreInputs: Array<{ value: number; weight: number }> = [];
  if (trend.direction !== 'insufficient') scoreInputs.push({ value: trend.direction === 'positive' ? 75 : trend.direction === 'negative' ? 25 : 55, weight: 20 });
  if (rsi14 !== null) scoreInputs.push({ value: Math.max(0, Math.min(100, 100 - Math.abs(rsi14 - 50) * 2)), weight: 20 });
  if (annualizedVolatility !== null) scoreInputs.push({ value: Math.max(0, Math.min(100, 100 - annualizedVolatility * 1.5)), weight: 20 });
  if (maxDrawdown !== null) scoreInputs.push({ value: Math.max(0, Math.min(100, 100 + maxDrawdown * 1.5)), weight: 20 });
  if (sharpe !== null) scoreInputs.push({ value: Math.max(0, Math.min(100, 50 + sharpe * 15)), weight: 20 });
  const dataScore = scoreInputs.length >= 3
    ? Math.round(scoreInputs.reduce((sum, item) => sum + item.value * item.weight, 0) / scoreInputs.reduce((sum, item) => sum + item.weight, 0))
    : null;
  if (prices.length < 200) warnings.push('Histórico inferior a 200 observações: SMA 200 indisponível.');
  if (returns.length < 30) warnings.push('Menos de 30 retornos válidos: simulação Monte Carlo indisponível.');
  if (input.source.toLowerCase().includes('yahoo')) warnings.push('Histórico obtido de endpoint público não oficial; cobertura, ajustes e disponibilidade podem variar.');
  if (prices.length < 252) warnings.push('A série contém menos de um ano completo de pregões; o cenário de 1 ano ainda não é exibido.');
  if (prices.length < 504) warnings.push('Histórico inferior a 2 anos: cenário de 3 anos indisponível.');
  if (prices.length < 756) warnings.push('Histórico inferior a 3 anos: cenário de 5 anos indisponível.');
  if (prices.length < 60) warnings.push('A amostra é curta para inferências de longo prazo; cenários extensos são altamente incertos.');
  return {
    symbol: input.symbol, source: input.source, sourceUrl: input.sourceUrl, methodology: input.methodology,
    asOf: series.at(-1)?.[0] ?? new Date().toISOString(), observations: prices.length,
    indicators: {
      sma: { '20': sma(prices, 20), '50': sma(prices, 50), '100': sma(prices, 100), '200': sma(prices, 200) },
      ema12, ema26, rsi14, macd, macdSignal, macdHistogram: macd !== null && macdSignal !== null ? macd - macdSignal : null,
      bollinger: { middle, upper, lower, position: bollingerPosition },
    },
    risk: { annualizedVolatility, maxDrawdown, sharpe, sortino, historicalVaR95: historicalVaR95 === null ? null : historicalVaR95 * 100, historicalCVaR95: historicalCVaR95 === null ? null : historicalCVaR95 * 100 },
    trend, scenarios, dataScore,
    dataScoreReason: dataScore === null
      ? 'Pontuação técnica indisponível: são necessários ao menos três indicadores calculáveis. A avaliação fundamentalista e o valuation permanecem separados e exigem dados contábeis confiáveis.'
      : 'Pontuação técnica provisória de 0 a 100, calculada com tendência, RSI, volatilidade, drawdown e Sharpe disponíveis. Não representa qualidade fundamentalista, valuation ou recomendação de investimento.',
    warnings,
  };
}
