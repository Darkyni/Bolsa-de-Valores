export type HypothesisCandidate = {
  statement: string;
  rationale: string;
  prediction: Record<string, unknown>;
  assumptions: string[];
  confidence: number;
};

export function parseHypothesisCandidates(raw: string): HypothesisCandidate[] {
  const normalized = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
  const start = normalized.indexOf('{');
  const end = normalized.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('MODEL_OUTPUT_NOT_JSON');
  const parsed = JSON.parse(normalized.slice(start, end + 1)) as { hypotheses?: unknown };
  if (!Array.isArray(parsed.hypotheses)) throw new Error('MODEL_HYPOTHESES_INVALID');
  return parsed.hypotheses.slice(0, 5).flatMap((item): HypothesisCandidate[] => {
    if (!item || typeof item !== 'object') return [];
    const value = item as Record<string, unknown>;
    const statement = typeof value.statement === 'string' ? value.statement.trim().slice(0, 4000) : '';
    const rationale = typeof value.rationale === 'string' ? value.rationale.trim().slice(0, 4000) : '';
    const prediction = value.prediction && typeof value.prediction === 'object' && !Array.isArray(value.prediction)
      ? value.prediction as Record<string, unknown> : null;
    const assumptions = Array.isArray(value.assumptions)
      ? value.assumptions.filter((entry): entry is string => typeof entry === 'string').slice(0, 8).map(entry => entry.trim().slice(0, 500)).filter(Boolean)
      : [];
    const confidence = typeof value.confidence === 'number' && Number.isFinite(value.confidence)
      ? Math.min(1, Math.max(0, value.confidence)) : null;
    if (statement.length < 12 || !prediction || confidence === null) return [];
    return [{ statement, rationale, prediction, assumptions, confidence }];
  });
}
