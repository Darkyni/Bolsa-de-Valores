import { describe, expect, it } from 'vitest';
import { glossaryTerms, searchGlossary } from '@/lib/glossary/terms';

describe('financial glossary', () => {
  it('contains a broad set of educational terms', () => {
    expect(glossaryTerms.length).toBeGreaterThanOrEqual(30);
  });

  it('finds terms by their name without case sensitivity', () => {
    expect(searchGlossary('cdi').map((item) => item.term)).toContain('CDI');
  });

  it('filters by category', () => {
    const results = searchGlossary('', 'fundos');
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((item) => item.category === 'fundos')).toBe(true);
  });

  it('searches explanatory text and related terms', () => {
    expect(searchGlossary('poder de compra').some((item) => item.term === 'Inflação')).toBe(true);
    expect(searchGlossary('Tesouro IPCA+').some((item) => item.term === 'IPCA')).toBe(true);
  });

  it('matches Portuguese terms when the query omits accents', () => {
    expect(searchGlossary('inflacao').some((item) => item.term === 'Inflação')).toBe(true);
  });

  it('returns no unrelated terms for an unknown query', () => {
    expect(searchGlossary('termo inexistente xyz')).toHaveLength(0);
  });
});
