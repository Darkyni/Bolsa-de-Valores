export type MarketEvidence = {
  title: string;
  publisher: string;
  sourceUrl: string;
  publishedAt: string;
  stance: 'bullish' | 'bearish' | 'neutral';
  claimType: 'fact' | 'opinion' | 'forecast';
  confidencePct: number;
};

export type MarketOutlookBalance = {
  status: 'balanced' | 'insufficient_evidence';
  bullishPct: number | null;
  bearishPct: number | null;
  neutralPct: number | null;
  evidenceCount: number;
  publisherCount: number;
  bullishCount: number;
  bearishCount: number;
  neutralCount: number;
  asOf: string;
  excludedCount: number;
  note: string;
};

/**
 * Balances dated, link-backed market evidence. This measures the mix of supplied
 * evidence; it does not verify the underlying claims or forecast asset returns.
 */
export function calculateMarketOutlookBalance(evidence: MarketEvidence[], now = new Date()): MarketOutlookBalance {
  const valid = evidence.filter(item => {
    if (!item.title.trim() || !item.publisher.trim()) return false;
    try { if (new URL(item.sourceUrl).protocol !== 'https:') return false; } catch { return false; }
    const published = Date.parse(item.publishedAt);
    if (!Number.isFinite(published) || published > now.getTime() || now.getTime() - published > 180 * 86400_000) return false;
    return Number.isFinite(item.confidencePct) && item.confidencePct >= 0 && item.confidencePct <= 100;
  });
  const totals = { bullish: 0, bearish: 0, neutral: 0 };
  const counts = { bullish: 0, bearish: 0, neutral: 0 };
  for (const item of valid) {
    const ageDays = (now.getTime() - Date.parse(item.publishedAt)) / 86400_000;
    const freshness = Math.exp(-ageDays / 90);
    const typeWeight = item.claimType === 'fact' ? 1 : item.claimType === 'forecast' ? 0.75 : 0.5;
    totals[item.stance] += item.confidencePct / 100 * freshness * typeWeight;
    counts[item.stance] += 1;
  }
  const total = totals.bullish + totals.bearish + totals.neutral;
  const publisherCount = new Set(valid.map(item => item.publisher.toLowerCase())).size;
  const enough = valid.length >= 3 && publisherCount >= 2 && total > 0;
  const pct = (value: number) => total > 0 ? Math.round(value / total * 100) : null;
  return {
    status: enough ? 'balanced' : 'insufficient_evidence',
    bullishPct: enough ? pct(totals.bullish) : null,
    bearishPct: enough ? pct(totals.bearish) : null,
    neutralPct: enough ? pct(totals.neutral) : null,
    evidenceCount: valid.length, publisherCount,
    bullishCount: counts.bullish, bearishCount: counts.bearish, neutralCount: counts.neutral,
    asOf: now.toISOString(), excludedCount: evidence.length - valid.length,
    note: enough
      ? 'Percentuais representam o equilíbrio ponderado das evidências fornecidas, não probabilidade de alta/queda nem consenso de todo o mercado. Alegações não foram verificadas automaticamente; abra as fontes antes de usar a conclusão.'
      : 'Evidência insuficiente: são necessários ao menos três itens recentes, de pelo menos dois publicadores distintos, com links HTTPS e data válida. Nenhuma visão predominante foi inferida.',
  };
}
