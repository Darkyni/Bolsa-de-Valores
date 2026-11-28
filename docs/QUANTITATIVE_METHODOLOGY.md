# Quantitative analysis methodology — v0.4.0

## Purpose and limits

The Analysis Lab is an educational comparison aid. It is not an investment recommendation, a forecast, a suitability assessment, or a guarantee. In v0.4.0 all metric values are manually entered by the user; no instrument ranking is published and no external asset values are implied.

## Dimensions and weights

| Dimension | Weight | Scoring transformation |
|---|---:|---|
| Historical annual return | 20% | `clamp((return + 5) * 5, 0, 100)` |
| Annualized volatility | 20% | `clamp(100 - volatility * 2.5, 0, 100)` |
| Maximum drawdown | 20% | `clamp(100 + drawdown * 2, 0, 100)`; drawdown is negative |
| Annual costs | 15% | `clamp(100 - cost * 20, 0, 100)` |
| Settlement/liquidity days | 10% | `clamp(100 - days * 2, 0, 100)` |
| Excess return vs benchmark | 15% | `clamp(50 + excess * 5, 0, 100)`; percentage points |

`clamp(x, 0, 100)` bounds a dimension score. The final score is a weighted mean over the available dimensions only. Coverage is the sum of the available dimension weights. At least three dimensions must be supplied; otherwise no aggregate score is displayed. This threshold is a product safeguard, not a statistical confidence interval.

## Comparability requirements

Users should only compare metrics that share the same measurement window, currency, tax treatment, benchmark convention, and return methodology. Volatility and drawdown depend on the observation frequency and sample period. Liquidity days must reflect the actual product rules, including conversion and settlement where applicable.

## Future changes

Before any automated ranking is released, the methodology must be versioned, reviewed, tested against representative instruments, disclose missing-data rules and survivorship limitations, and identify the exact source and reference date for every input. The current model must not be presented as an automated market ranking.
