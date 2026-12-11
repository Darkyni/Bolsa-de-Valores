export type CryptoFundamentalMetrics = {
  marketCapUsd?: number | null;
  volume24hUsd?: number | null;
  fullyDilutedValuationUsd?: number | null;
  circulatingSupplyPct?: number | null;
  activeAddressGrowth30dPct?: number | null;
  transactionGrowth30dPct?: number | null;
  developerActivityScore?: number | null;
  volatility30dPct?: number | null;
  maxDrawdown365dPct?: number | null;
  securityIncidents365d?: number | null;
  top10HolderConcentrationPct?: number | null;
};

export type CryptoFundamentalScore = {
  score: number | null;
  label: 'Muito fraco' | 'Fraco' | 'Neutro' | 'Bom' | 'Muito bom' | 'Cobertura insuficiente';
  coveragePct: number;
  availableFactors: string[];
  missingFactors: string[];
  source: string | null;
  sourceUrl: string | null;
  asOf: string | null;
  reason: string;
  methodologyVersion: '1.0';
};

type Factor = { key: keyof CryptoFundamentalMetrics; label: string; weight: number; score: (value: number) => number; valid?: (value: number) => boolean };
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const linear = (n: number, low: number, high: number) => clamp((n - low) / (high - low) * 100);
const inverse = (n: number, best: number, worst: number) => clamp((worst - n) / (worst - best) * 100);
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

const FACTORS: Factor[] = [
  { key: 'volume24hUsd', label: 'Liquidez relativa ao valor de mercado', weight: 15, valid: n => n >= 0, score: (n, ) => linear(n, 0, 0.15) },
  { key: 'circulatingSupplyPct', label: 'Oferta em circulação', weight: 15, valid: n => n >= 0 && n <= 100, score: n => linear(n, 20, 90) },
  { key: 'fullyDilutedValuationUsd', label: 'Diluição potencial (FDV/valor de mercado)', weight: 15, valid: n => n > 0, score: n => inverse(n, 1, 5) },
  { key: 'activeAddressGrowth30dPct', label: 'Crescimento de endereços ativos', weight: 15, score: n => linear(n, -30, 30) },
  { key: 'transactionGrowth30dPct', label: 'Crescimento de transações', weight: 10, score: n => linear(n, -30, 30) },
  { key: 'developerActivityScore', label: 'Atividade de desenvolvimento', weight: 10, valid: n => n >= 0 && n <= 100, score: n => n },
  { key: 'volatility30dPct', label: 'Volatilidade de 30 dias', weight: 10, valid: n => n >= 0, score: n => inverse(n, 20, 120) },
  { key: 'maxDrawdown365dPct', label: 'Drawdown máximo em 12 meses', weight: 5, valid: n => n >= 0 && n <= 100, score: n => inverse(n, 10, 90) },
  { key: 'securityIncidents365d', label: 'Incidentes de segurança', weight: 5, valid: n => n >= 0, score: n => inverse(n, 0, 5) },
];

export function calculateCryptoFundamentalScore(input: {
  metrics: CryptoFundamentalMetrics;
  source?: string | null;
  sourceUrl?: string | null;
  asOf?: string | null;
}): CryptoFundamentalScore {
  const available = FACTORS.flatMap(factor => {
    const raw = input.metrics[factor.key];
    if (!finite(raw) || !(factor.valid?.(raw) ?? true)) return [];
    let value = raw;
    if (factor.key === 'volume24hUsd') {
      const marketCap = input.metrics.marketCapUsd;
      if (!finite(marketCap) || marketCap <= 0) return [];
      value = raw / marketCap;
    }
    if (factor.key === 'fullyDilutedValuationUsd') {
      const marketCap = input.metrics.marketCapUsd;
      if (!finite(marketCap) || marketCap <= 0) return [];
      value = raw / marketCap;
    }
    return [{ ...factor, result: factor.score(value) }];
  });
  const weight = available.reduce((sum, factor) => sum + factor.weight, 0);
  const missingFactors = FACTORS.filter(factor => {
    const value = input.metrics[factor.key];
    if (!finite(value) || !(factor.valid?.(value) ?? true)) return true;
    if ((factor.key === 'volume24hUsd' || factor.key === 'fullyDilutedValuationUsd') && (!finite(input.metrics.marketCapUsd) || input.metrics.marketCapUsd <= 0)) return true;
    return false;
  }).map(factor => factor.label);
  const availableFactors = available.map(factor => factor.label);
  if (weight < 60 || available.length < 5) return {
    score: null, label: 'Cobertura insuficiente', coveragePct: weight,
    availableFactors, missingFactors, source: input.source ?? null,
    sourceUrl: input.sourceUrl ?? null, asOf: input.asOf ?? null,
    reason: 'Não há dados suficientes para pontuar o ativo: são necessários ao menos cinco fatores e 60% de cobertura ponderada. Métricas on-chain ausentes não são presumidas.',
    methodologyVersion: '1.0',
  };
  const score = Math.round(available.reduce((sum, factor) => sum + factor.weight * factor.result, 0) / weight);
  return {
    score,
    label: score < 20 ? 'Muito fraco' : score < 40 ? 'Fraco' : score < 60 ? 'Neutro' : score < 80 ? 'Bom' : 'Muito bom',
    coveragePct: weight, availableFactors, missingFactors,
    source: input.source ?? null, sourceUrl: input.sourceUrl ?? null, asOf: input.asOf ?? null,
    reason: 'Score heurístico de fundamentos de rede, tokenomics, liquidez, segurança e risco. Não equivale a valuation de empresa, não prevê preço e depende da comparabilidade das fontes e métricas.',
    methodologyVersion: '1.0',
  };
}
