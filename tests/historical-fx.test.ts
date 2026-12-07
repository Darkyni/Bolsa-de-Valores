import { describe, expect, it } from 'vitest';
import { convertPricesWithHistoricalFx } from '../lib/market-data/historical-fx';

describe('historical FX alignment', () => {
  it('uses the latest available prior business-day rate', () => {
    const result = convertPricesWithHistoricalFx(
      [{date:'2026-01-05',close:100},{date:'2026-01-06',close:110}],
      [{date:'2026-01-02',rate:5.0},{date:'2026-01-06',rate:5.1}],
    );
    expect(result).toEqual([{date:'2026-01-05',close:500},{date:'2026-01-06',close:561}]);
  });

  it('rejects stale FX instead of carrying an old rate across provider gaps', () => {
    const result = convertPricesWithHistoricalFx(
      [{date:'2026-01-05',close:100},{date:'2026-01-20',close:110}],
      [{date:'2026-01-02',rate:5.0}],
      7,
    );
    expect(result).toBeNull();
  });

  it('rejects future-only rates and malformed or non-positive observations', () => {
    expect(convertPricesWithHistoricalFx(
      [{date:'2026-01-05',close:100}],
      [{date:'2026-01-06',rate:5.0}],
    )).toBeNull();
    expect(convertPricesWithHistoricalFx(
      [{date:'2026-02-30',close:100}],
      [{date:'2026-01-05',rate:5.0}],
    )).toBeNull();
    expect(convertPricesWithHistoricalFx(
      [{date:'2026-01-05',close:100}],
      [{date:'2026-01-05',rate:0}],
    )).toBeNull();
  });
});
