import { describe, expect, it } from 'vitest';
import { evaluatePairedBenchmark } from '../lib/intelligence/evaluation';

describe('paired intelligence benchmark evaluation', () => {
  it('identifies a candidate with a clear and repeatable improvement', () => {
    const observations = Array.from({ length: 40 }, (_, index) => ({
      caseId: `case-${index}`,
      baselineScore: 0.6,
      candidateScore: 0.8,
    }));
    const result = evaluatePairedBenchmark(observations);
    expect(result.decision).toBe('candidate_better');
    expect(result.sampleSize).toBe(40);
    expect(result.confidenceInterval95.lower).toBeGreaterThan(0.01);
    expect(result.confidenceIntervalMethod).toBe('student_t_95_paired');
  });

  it('uses the two-sided 95% Student-t critical value at 29 degrees of freedom', () => {
    const observations = Array.from({ length: 30 }, (_, index) => ({
      caseId: `case-${index}`,
      baselineScore: 0.5,
      candidateScore: 0.5 + (index % 2 === 0 ? 0.1 : -0.1),
    }));
    expect(evaluatePairedBenchmark(observations).confidenceCriticalValue95).toBeCloseTo(2.045, 3);
  });

  it('approaches the normal critical value as the sample grows', () => {
    const observations = Array.from({ length: 10000 }, (_, index) => ({
      caseId: `case-${index}`,
      baselineScore: 0.5,
      candidateScore: 0.5 + (index % 2 === 0 ? 0.1 : -0.1),
    }));
    expect(evaluatePairedBenchmark(observations).confidenceCriticalValue95).toBeCloseTo(1.96, 2);
  });

  it('does not promote a candidate when the sample is too small', () => {
    const observations = Array.from({ length: 8 }, (_, index) => ({
      caseId: `case-${index}`,
      baselineScore: 0.6,
      candidateScore: 0.95,
    }));
    expect(evaluatePairedBenchmark(observations).decision).toBe('insufficient_data');
  });

  it('detects a statistically clear regression', () => {
    const observations = Array.from({ length: 40 }, (_, index) => ({
      caseId: `case-${index}`,
      baselineScore: 0.9,
      candidateScore: 0.7,
    }));
    expect(evaluatePairedBenchmark(observations).decision).toBe('baseline_better');
  });

  it('ignores duplicate, out-of-range and non-finite cases', () => {
    const result = evaluatePairedBenchmark([
      { caseId: 'same', baselineScore: 0.5, candidateScore: 0.6 },
      { caseId: 'same', baselineScore: 0.5, candidateScore: 0.9 },
      { caseId: 'bad-range', baselineScore: 1.2, candidateScore: 0.9 },
      { caseId: 'bad-number', baselineScore: 0.5, candidateScore: Number.NaN },
    ]);
    expect(result.sampleSize).toBe(1);
    expect(result.decision).toBe('insufficient_data');
  });

  it('keeps ambiguous results inconclusive instead of inventing a win', () => {
    const observations = Array.from({ length: 40 }, (_, index) => ({
      caseId: `case-${index}`,
      baselineScore: 0.7,
      candidateScore: index % 2 === 0 ? 0.71 : 0.69,
    }));
    expect(evaluatePairedBenchmark(observations).decision).toBe('inconclusive');
  });
});
