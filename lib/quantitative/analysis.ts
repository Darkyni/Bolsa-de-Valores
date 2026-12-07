export type PricePoint = { date: string; close: number };
export type QuantitativeAnalysis = {
  symbol: string;
  source: string;
  sourceUrl: string;
  methodology: string;
  asOf: string;
  historyStart: string | null;
  historyEnd: string | null;
  sampleYears: number;
  observations: number;
  priceBasis: 'adjusted_close' | 'close';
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
  technicalScore: number | null;
  technicalScoreCoverage: number;
  technicalScoreLabel: 'Muito baixista' | 'Baixista' | 'Neutro' | 'Altista' | 'Muito altista' | 'Amostra insuficiente';
  technicalScoreReason: string;
  dataScore: null;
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

function validIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00.000Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function calculateQuantitativeAnalysis(input: {
  symbol: string;
  points: PricePoint[];
  source: string;
  sourceUrl: string;
  methodology: string;
  currentPrice?: number | null;
  simulations?: number;
  priceBasis?: 'adjusted_close' | 'close';
}): QuantitativeAnalysis {
  const unique = new Map<string, number>();
  let invalidObservations = 0;
  let duplicateObservations = 0;
  for (const point of input.points) {
    const close = Number(point.close);
    if (!validIsoDate(point.date) || !Number.isFinite(close) || close <= 0) {
      invalidObservations++;
      continue;
    }
    if (unique.has(point.date)) {
      duplicateObservations++;
      continue;
    }
    unique.set(point.date, close);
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
  // These ratios deliberately use a zero risk-free-rate assumption; it is disclosed in the UI.
  const sharpe = arithmeticMean !== null && dailyVol !== null && dailyVol > 0 ? (arithmeticMean / dailyVol) * Math.sqrt(252) : null;
  const sortino = arithmeticMean !== null && downsideDeviation !== null && downsideDeviation > 0 ? (arithmeticMean / downsideDeviation) * Math.sqrt(252) : null;
  const losses = returns.map(value => -value);
  const historicalVaR95 = percentile(losses, 0.95);
  const tailLosses = losses.filter(value => historicalVaR95 !== null && value >= historicalVaR95);
  const historicalCVaR95 = mean(tailLosses);

  // Regress log-prices rather than nominal prices so trend direction is scale-independent.
  const trend = (() => {
    if (prices.length < 20) return { direction: 'insufficient' as const, slope: null, rSquared: null };
    const logPrices = prices.map(Math.log);
    const xMean = (logPrices.length - 1) / 2;
    const yMean = mean(logPrices)!;
    let numerator = 0;
    let denominator = 0;
    for (let i = 0; i < logPrices.length; i++) {
      numerator += (i - xMean) * (logPrices[i] - yMean);
      denominator += (i - xMean) ** 2;
    }
    const slope = denominator ? numerator / denominator : 0;
    const intercept = yMean - slope * xMean;
    const ssTotal = logPrices.reduce((sum, value) => sum + (value - yMean) ** 2, 0);
    const ssResidual = logPrices.reduce((sum, value, i) => sum + (value - (intercept + slope * i)) ** 2, 0);
    const rSquared = ssTotal > 0 ? Math.max(0, Math.min(1, 1 - ssResidual / ssTotal)) : 0;
    return {
      direction: slope > 0.0002 ? 'positive' as const : slope < -0.0002 ? 'negative' as const : 'sideways' as const,
      slope,
      rSquared,
    };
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

  // Transparent technical-only score. Missing indicators are excluded and the
  // remaining weights are normalized; coverage is reported to avoid false precision.
  const technicalFactors: Array<{ weight: number; signal: number | null }> = [
    { weight: 15, signal: middle !== null && last !== null ? (last > middle ? 1 : last < middle ? -1 : 0) : null },
    { weight: 15, signal: sma(prices, 20) !== null && sma(prices, 50) !== null ? (sma(prices, 20)! > sma(prices, 50)! ? 1 : sma(prices, 20)! < sma(prices, 50)! ? -1 : 0) : null },
    { weight: 20, signal: sma(prices, 50) !== null && sma(prices, 200) !== null ? (sma(prices, 50)! > sma(prices, 200)! ? 1 : sma(prices, 50)! < sma(prices, 200)! ? -1 : 0) : null },
    { weight: 20, signal: prices.length >= 127 ? Math.max(-1, Math.min(1, Math.log(prices.at(-1)! / prices[prices.length - 127]) / 0.20)) : null },
    { weight: 15, signal: rsi14 === null ? null : Math.max(-1, Math.min(1, (rsi14 - 50) / 25)) },
    { weight: 15, signal: macd === null || macdSignal === null ? null : (macd > macdSignal ? 1 : macd < macdSignal ? -1 : 0) },
  ];
  const availableFactors = technicalFactors.filter((factor): factor is { weight: number; signal: number } => factor.signal !== null && Number.isFinite(factor.signal));
  const availableWeight = availableFactors.reduce((sum, factor) => sum + factor.weight, 0);
  const technicalScoreCoverage = Math.round(availableWeight);
  const technicalScore = prices.length >= 30 && availableWeight >= 30
    ? Math.round(50 + 50 * availableFactors.reduce((sum, factor) => sum + factor.weight * factor.signal, 0) / availableWeight)
    : null;
  const technicalScoreLabel: QuantitativeAnalysis['technicalScoreLabel'] = technicalScore === null
    ? 'Amostra insuficiente'
    : technicalScore < 20 ? 'Muito baixista'
    : technicalScore < 40 ? 'Baixista'
    : technicalScore < 60 ? 'Neutro'
    : technicalScore < 80 ? 'Altista'
    : 'Muito altista';

  // Long horizons require a materially longer observed history; no 3y/5y labels from short samples.
  const horizons = [
    { days: 21, horizon: '1 mês', minimumObservations: 30 },
    { days: 63, horizon: '3 meses', minimumObservations: 63 },
    { days: 126, horizon: '6 meses', minimumObservations: 126 },
    { days: 252, horizon: '1 ano', minimumObservations: 252 },
    { days: 756, horizon: '3 anos', minimumObservations: 756 },
    { days: 1260, horizon: '5 anos', minimumObservations: 1000 },
  ];
  const scenarios: QuantitativeAnalysis['scenarios'] = [];
  const simulations = Math.max(1000, Math.min(10000, input.simulations ?? 5000));
  if (last !== null && returns.length >= 30) {
    const random = seededRandom(hash(input.symbol + series.at(-1)?.[0] + prices.length));
    const checkpoints = new Set(horizons.map(item => item.days));
    const paths = new Map<number, number[]>();
    for (const item of horizons) {
      if (prices.length >= item.minimumObservations) paths.set(item.days, []);
    }
    const maxHorizon = Math.max(...paths.keys());
    // Historical bootstrap samples observed daily log-returns, retaining skew and fat-tail observations.
    for (let path = 0; path < simulations; path++) {
      let cumulativeLogReturn = 0;
      for (let day = 1; day <= maxHorizon; day++) {
        const sampledReturn = returns[Math.floor(random() * returns.length)];
        cumulativeLogReturn += sampledReturn;
        if (checkpoints.has(day) && paths.has(day)) {
          const projected = last * Math.exp(cumulativeLogReturn);
          if (Number.isFinite(projected) && projected > 0) paths.get(day)!.push(projected);
        }
      }
    }
    for (const item of horizons) {
      const values = paths.get(item.days);
      if (!values || values.length < simulations * 0.95) continue;
      scenarios.push({
        horizon: item.horizon,
        days: item.days,
        p5: percentile(values, 0.05)!,
        p25: percentile(values, 0.25)!,
        median: percentile(values, 0.5)!,
        p75: percentile(values, 0.75)!,
        p95: percentile(values, 0.95)!,
        probabilityOfLoss: values.filter(value => value < last).length / values.length * 100,
      });
    }
  }

  const historyStart = series[0]?.[0] ?? null;
  const historyEnd = series.at(-1)?.[0] ?? null;
  const sampleYears = historyStart && historyEnd
    ? Math.max(0, (Date.parse(historyEnd + 'T00:00:00Z') - Date.parse(historyStart + 'T00:00:00Z')) / (365.2425 * 86400_000))
    : 0;
  const warnings: string[] = [];
  if (invalidObservations) warnings.push(`${invalidObservations} observações inválidas foram descartadas.`);
  if (duplicateObservations) warnings.push(`${duplicateObservations} datas duplicadas foram ignoradas; a primeira observação válida foi preservada.`);
  if (prices.length < 20) warnings.push('Menos de 20 observações válidas: vários indicadores não são calculáveis.');
  if (prices.length < 200) warnings.push('Histórico inferior a 200 observações: SMA 200 indisponível.');
  if (returns.length < 30) warnings.push('Menos de 30 retornos válidos: cenários estatísticos indisponíveis.');
  if (prices.length < 252) warnings.push('A série contém menos de um ano de pregões; o cenário de 1 ano não é exibido.');
  if (prices.length < 756) warnings.push('Histórico inferior a aproximadamente 3 anos de pregões: cenário de 3 anos indisponível.');
  if (prices.length < 1000) warnings.push('Histórico inferior a aproximadamente 4 anos de pregões: cenário de 5 anos indisponível.');
  if (prices.length < 60) warnings.push('A amostra é curta para inferências de longo prazo; resultados estatísticos são especialmente incertos.');
  if (input.source.toLowerCase().includes('yahoo')) warnings.push('Histórico obtido de endpoint público não oficial; cobertura, ajustes e disponibilidade podem variar.');
  if (input.priceBasis === 'close') warnings.push('A fonte não forneceu uma série completa de fechamentos ajustados; os cálculos usam fechamentos não ajustados e podem não refletir dividendos e eventos corporativos.');
  return {
    symbol: input.symbol,
    source: input.source,
    sourceUrl: input.sourceUrl,
    methodology: input.methodology,
    asOf: historyEnd ?? new Date().toISOString(),
    historyStart,
    historyEnd,
    sampleYears,
    observations: prices.length,
    priceBasis: input.priceBasis ?? 'adjusted_close',
    indicators: {
      sma: { '20': sma(prices, 20), '50': sma(prices, 50), '100': sma(prices, 100), '200': sma(prices, 200) },
      ema12, ema26, rsi14, macd, macdSignal, macdHistogram: macd !== null && macdSignal !== null ? macd - macdSignal : null,
      bollinger: { middle, upper, lower, position: bollingerPosition },
    },
    risk: {
      annualizedVolatility,
      maxDrawdown,
      sharpe,
      sortino,
      historicalVaR95: historicalVaR95 === null ? null : historicalVaR95 * 100,
      historicalCVaR95: historicalCVaR95 === null ? null : historicalCVaR95 * 100,
    },
    trend,
    scenarios,
    technicalScore,
    technicalScoreCoverage,
    technicalScoreLabel,
    technicalScoreReason: technicalScore === null
      ? 'São necessários pelo menos 30 preços válidos e 30% dos fatores técnicos disponíveis.'
      : 'Pontuação técnica de 0 a 100, ponderando preço versus SMA 20 (15%), SMA 20 versus SMA 50 (15%), SMA 50 versus SMA 200 (20%), momentum de 6 meses (20%), RSI 14 (15%) e MACD versus sinal (15%). Fatores sem histórico suficiente são excluídos e os pesos restantes são normalizados. Não é nota fundamentalista nem recomendação.',
    dataScore: null,
    dataScoreReason: 'A avaliação fundamentalista global requer demonstrações financeiras, múltiplos e expectativas comparáveis. A pontuação técnica é apresentada separadamente e não substitui esses dados.',
    warnings,
  };
}
