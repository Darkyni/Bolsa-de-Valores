# Quantitative analytics

## Performance engine

`lib/analytics/performance.ts` calculates price-series cumulative return, annualized return, sample volatility, maximum drawdown, best/worst period and positive/negative period counts. It rejects non-positive/non-finite values, removes duplicate dates deterministically and returns null when the sample is too small.

**Interpretation guardrail:** this is price return, not total return. It must not be used for funds or equities as a total-return measure unless distributions, splits and other corporate actions have been adjusted upstream. Annualization depends on observation frequency; callers must set `periodsPerYear` correctly. Irregular observations should be normalized or explicitly labeled before annualized volatility is displayed.

## Comparable ranking engine

`lib/analytics/market-ranking.ts` accepts an explicit weighted metric configuration and excludes assets that fail freshness, license, sample-size, coverage or metric completeness gates. It normalizes values within groups that share asset class, currency and benchmark, and returns an exclusion ledger plus methodology.

The engine does not discover candidates, fetch market prices, infer missing metrics or make personalized recommendations. Production callers must supply verified metrics and a reviewed license decision. Scores are relative to the supplied sample, not forecasts.
