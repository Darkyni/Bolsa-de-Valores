import { describe, expect, it } from 'vitest';
import { parseHypothesisCandidates } from '../lib/intelligence/hypotheses';

describe('Krypton hypothesis output validation', () => {
  it('accepts structured, testable hypotheses and clamps confidence', () => {
    const result = parseHypothesisCandidates(JSON.stringify({ hypotheses: [{
      statement: 'A adoção de chips especializados reduz o custo de inferência.',
      rationale: 'A pesquisa aponta maior eficiência por watt.',
      prediction: { metric: 'cost_per_token', direction: 'decrease' },
      assumptions: ['A carga de trabalho permanece comparável.'],
      confidence: 1.4,
    }] }));
    expect(result).toHaveLength(1);
    expect(result[0].confidence).toBe(1);
    expect(result[0].prediction.metric).toBe('cost_per_token');
  });

  it('rejects malformed output and drops non-testable candidates', () => {
    expect(() => parseHypothesisCandidates('not json')).toThrow('MODEL_OUTPUT_NOT_JSON');
    expect(() => parseHypothesisCandidates('{"items":[]}')).toThrow('MODEL_HYPOTHESES_INVALID');
    expect(parseHypothesisCandidates(JSON.stringify({ hypotheses: [{ statement: 'Vago', confidence: 0.5 }] }))).toEqual([]);
  });

  it('limits the number of proposed hypotheses to five', () => {
    const hypotheses = Array.from({ length: 8 }, (_, index) => ({
      statement: `Hipótese testável número ${index}.`,
      prediction: { metric: 'observed_change' },
      confidence: 0.5,
    }));
    expect(parseHypothesisCandidates(JSON.stringify({ hypotheses }))).toHaveLength(5);
  });
});
