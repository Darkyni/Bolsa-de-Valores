export type FundamentalAssetClass = 'equity' | 'fii' | 'etf' | 'bdr' | 'crypto' | 'fixed_income' | 'other';

export type FundamentalMetrics = {
  // Company metrics. Percentages are percentage points (e.g. 12.5 means 12.5%).
  revenueGrowthPct?: number | null;
  operatingMarginPct?: number | null;
  netMarginPct?: number | null;
  returnOnEquityPct?: number | null;
  debtToEquity?: number | null;
  freeCashFlowMarginPct?: number | null;
  priceToEarnings?: number | null;
  // FII metrics. Yield values are percentage points, not fractions.
  priceToNav?: number | null;
  dividendYield12mPct?: number | null;
  dividendYield1mPct?: number | null;
  equityToAssetsPct?: number | null;
  debtToAssetsPct?: number | null;
  vacancyRatePct?: number | null;
  distributionCoveragePct?: number | null;
};

export type FundamentalScore = {
  assetClass: FundamentalAssetClass;
  score: number | null;
  label: 'Muito fraco' | 'Fraco' | 'Neutro' | 'Bom' | 'Muito bom' | 'Cobertura insuficiente' | 'Não aplicável';
  coveragePct: number;
  availableFactors: string[];
  missingFactors: string[];
  source: string | null;
  asOf: string | null;
  reason: string;
  methodologyVersion: '1.0';
};

type Factor = { key: keyof FundamentalMetrics; label: string; weight: number; score: (value: number) => number; valid?: (value: number) => boolean };

const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));
const linear = (value: number, low: number, high: number) => clamp((value - low) / (high - low) * 100);
const inverse = (value: number, best: number, worst: number) => clamp((worst - value) / (worst - best) * 100);

const EQUITY_FACTORS: Factor[] = [
  { key: 'revenueGrowthPct', label: 'Crescimento da receita', weight: 15, score: v => linear(v, -20, 30) },
  { key: 'operatingMarginPct', label: 'Margem operacional', weight: 15, score: v => linear(v, -5, 25) },
  { key: 'netMarginPct', label: 'Margem líquida', weight: 10, score: v => linear(v, -10, 20) },
  { key: 'returnOnEquityPct', label: 'Retorno sobre patrimônio (ROE)', weight: 15, score: v => linear(v, -5, 25) },
  { key: 'debtToEquity', label: 'Alavancagem dívida/patrimônio', weight: 15, valid: v => v >= 0, score: v => inverse(v, 0, 3) },
  { key: 'freeCashFlowMarginPct', label: 'Margem de fluxo de caixa livre', weight: 15, score: v => linear(v, -10, 20) },
  { key: 'priceToEarnings', label: 'Valuation P/L', weight: 15, valid: v => v > 0, score: v => v <= 18 ? linear(v, 5, 18) : inverse(v, 18, 45) },
];

const FII_FACTORS: Factor[] = [
  { key: 'priceToNav', label: 'Preço/valor patrimonial', weight: 20, valid: v => v > 0, score: v => v <= 1 ? linear(v, 0.65, 1) : inverse(v, 1, 1.6) },
  { key: 'dividendYield12mPct', label: 'Dividend yield de 12 meses', weight: 15, valid: v => v >= 0, score: v => linear(v, 2, 12) },
  { key: 'equityToAssetsPct', label: 'Patrimônio líquido/ativos', weight: 15, valid: v => v >= 0 && v <= 100, score: v => linear(v, 10, 90) },
  { key: 'debtToAssetsPct', label: 'Dívida/ativos', weight: 15, valid: v => v >= 0 && v <= 100, score: v => inverse(v, 0, 60) },
  { key: 'vacancyRatePct', label: 'Vacância', weight: 15, valid: v => v >= 0 && v <= 100, score: v => inverse(v, 0, 30) },
  { key: 'distributionCoveragePct', label: 'Cobertura das distribuições', weight: 10, valid: v => v >= 0, score: v => linear(v, 70, 130) },
  { key: 'dividendYield1mPct', label: 'Rendimento do último mês', weight: 10, valid: v => v >= 0, score: v => linear(v, 0, 1.2) },
];

function unsupported(assetClass: FundamentalAssetClass, source: string | null, asOf: string | null, reason: string): FundamentalScore {
  return {
    assetClass, score: null, label: 'Não aplicável', coveragePct: 0,
    availableFactors: [], missingFactors: [], source, asOf,
    reason, methodologyVersion: '1.0',
  };
}

/**
 * Class-specific, coverage-aware fundamental score.
 * This is a transparent heuristic, not a valuation model or investment recommendation.
 * Missing values never receive a neutral or zero score: their weights are excluded.
 */
export function calculateFundamentalScore(input: {
  assetClass: FundamentalAssetClass;
  metrics: FundamentalMetrics;
  source?: string | null;
  asOf?: string | null;
}): FundamentalScore {
  const source = input.source ?? null;
  const asOf = input.asOf ?? null;
  if (input.assetClass === 'etf' || input.assetClass === 'bdr') {
    return unsupported(input.assetClass, source, asOf,
      'A avaliação exige dados de composição e exposição dos ativos subjacentes. Não se aplica uma nota de empresa ao veículo ou recibo sem análise look-through.');
  }
  if (input.assetClass === 'crypto' || input.assetClass === 'fixed_income' || input.assetClass === 'other') {
    return unsupported(input.assetClass, source, asOf,
      'Esta classe exige metodologia própria e dados específicos de protocolo, emissor, crédito, duration ou fluxo contratual. O modelo de ações/FIIs não é aplicável.');
  }

  const factors = input.assetClass === 'equity' ? EQUITY_FACTORS : FII_FACTORS;
  const available = factors.flatMap(factor => {
    const value = input.metrics[factor.key];
    return finite(value) && (factor.valid?.(value) ?? true) ? [{ ...factor, value, result: factor.score(value) }] : [];
  });
  const weight = available.reduce((sum, factor) => sum + factor.weight, 0);
  const coveragePct = Math.round(weight);
  const minimumCoverage = input.assetClass === 'equity' ? 60 : 60;
  const minimumFactors = input.assetClass === 'equity' ? 4 : 4;
  const missingFactors = factors.filter(factor => { const value = input.metrics[factor.key]; return !finite(value) || !(factor.valid?.(value) ?? true); }).map(factor => factor.label);
  const availableFactors = available.map(factor => factor.label);
  if (weight < minimumCoverage || available.length < minimumFactors) {
    return {
      assetClass: input.assetClass, score: null, label: 'Cobertura insuficiente',
      coveragePct, availableFactors, missingFactors, source, asOf,
      reason: `Dados insuficientes: são necessários pelo menos ${minimumFactors} fatores e ${minimumCoverage}% de cobertura ponderada. Disponível: ${coveragePct}%.`,
      methodologyVersion: '1.0',
    };
  }
  const score = Math.round(available.reduce((sum, factor) => sum + factor.weight * factor.result, 0) / weight);
  const label: FundamentalScore['label'] = score < 20 ? 'Muito fraco' : score < 40 ? 'Fraco' : score < 60 ? 'Neutro' : score < 80 ? 'Bom' : 'Muito bom';
  return {
    assetClass: input.assetClass, score, label, coveragePct,
    availableFactors, missingFactors, source, asOf,
    reason: `Pontuação heurística específica para ${input.assetClass === 'equity' ? 'ações' : 'FIIs'}, com ${coveragePct}% de cobertura. Os pesos disponíveis foram normalizados; fatores ausentes não foram presumidos. Não é recomendação nem previsão de retorno.`,
    methodologyVersion: '1.0',
  };
}
