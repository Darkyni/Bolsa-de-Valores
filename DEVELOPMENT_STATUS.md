# Development status — 0.9.4

Updated: 2026-11-28

## Product objective
A standalone, Portuguese-language financial intelligence and education platform. It monitors real financial/economic information, explains investment products and risks, compares scenarios and supports hypothetical tracking. It is not a broker, custodian, order router or personalized investment-advice service. Data must carry source, reference date, freshness and licensing status; missing or stale values must never be disguised as current. The interface must be intuitive for beginners without sacrificing analytical depth.

## Implemented in code
- [x] Quantitative performance engine: cumulative and annualized price return, sample volatility, maximum drawdown, best/worst period, positive/negative periods, sample coverage and interpretation warnings.
- [x] Comparable-asset ranking engine with explicit weighted metrics, min-max normalization, comparability groups and eligibility/exclusion ledger. No live ranking is published without verified licensed observations.
- [x] Provider-neutral market-data contract with provenance, currency, quality, status, timestamps, delay and explicit unavailable states.
- [x] /economy: official BCB SGS macroeconomic indicators and historical charts (CDI 4389, Selic 432, IPCA 433 and USD/BRL 1).
- [x] Dashboard: reuses the live official macroeconomic indicators component instead of showing hard-coded empty market cards.
- [x] /funds: CVM fund/class search UI, optional filters for type, classification and situation, latest report metrics and historical chart.
- [x] CVM latest report summary selects the latest competence and aggregates only additive subclass measures; quota value and investor count are withheld when multiple subclasses prevent valid aggregation.
- [x] CVM search enrichment now batches daily observations for the visible result set in one request instead of making one request per fund. CNPJs are normalized before grouping; separate classes are never mixed.
- [x] CVM ingestion worker, read-only API and scheduled workflow prepared; actual Supabase setup, migrations and first ingestion remain unverified.
- [x] /comparison: existing CDB CDI-linked vs prefixado comparator, plus reusable fixed-income scenario calculation with disclosed simplified assumptions.
- [x] /portfolio: hypothetical local portfolio with manual positions, HHI concentration and effective number of priced positions. FX conversion, cash flows, tax lots and benchmark attribution remain pending.
- [x] /academy: 12 lessons in six tracks, local progress and integrated spaced-repetition self-assessment with due dates and review queue count.
- [x] /news: official Banco Central news feed API and UI. Only headlines/summary and links from BCB domain are shown; full content remains on the official site.
- [x] /calendar: official Copom meeting dates published by BCB for December 2026 and calendar year 2027. This is not yet a complete IBGE/Tesouro/CVM/corporate/global calendar.
- [x] /data-sources: provider configuration transparency. Environment-variable presence is not a live health or licensing check.
- [x] /markets, /equities, /fiis, /fixed-income and /crypto: dedicated asset-class pages with planned coverage, analysis capabilities and explicit provider status. They intentionally show no market quotes until the relevant feed is validated.
- [x] /glossary, /watchlist, dashboard navigation, methodology and data-source documentation.
- [x] Automated tests added for market-data contracts, performance, rankings, portfolio, fixed-income engines, spaced repetition, latest CVM summary and batched grouping, RSS parsing and Copom calendar.

## Validation and deployment
- [ ] Full npm run typecheck, npm test, npm run lint and npm run build have not been executed successfully in a dependency-enabled environment.
- [ ] Vercel deployment status must be checked for the latest branch commit; a pending status is not a successful deployment.
- [ ] Browser, responsive and WCAG 2.2 AA checks remain pending.
- [ ] Supabase migrations 001–003 and CVM ingestion have not been verified against a live project.
- [ ] GitHub Actions ingestion workflow secrets and scheduled run remain unverified.

## Pending modules and next work
- [ ] B3 equities, FIIs, ETFs, corporate actions, dividends and current/historical prices from a licensed source; the asset-class user journeys now exist, but the data feed remains pending.
- [ ] Fund detailed profiles, peer groups and total-return analysis with distribution adjustments; do not treat NAV growth as return.
- [ ] Fixed-income public curves and issuer-specific product terms.
- [ ] Crypto, international indices, FX and commodities with provider and redistribution-rights review.
- [ ] Connect eligible live data to ranking/screener; no fabricated or unlicensed rankings.
- [ ] Expand news beyond BCB only after official source/feed verification and source terms review.
- [ ] Expand economic calendar to IBGE, Tesouro, CVM, corporate disclosures and global events with explicit source/timezone.
- [ ] Portfolio cash flows, time-weighted/money-weighted returns, benchmark attribution, risk contribution and tax lots.
- [ ] Academy adaptive diagnostics, scored assessments and durable per-account review queue.
- [ ] Auth, cloud persistence, account security, observability, load/performance tests and production release review.

## Data and safety limitations
- BCB SGS is the only currently connected macroeconomic data source. The BCB news route uses an official RSS feed endpoint and validates article links to the BCB domain; availability must be confirmed in deployment.
- Copom dates are copied from published BCB calendars/communiqués and may be revised. No time is shown unless the source provides it.
- CVM data is not displayed until Supabase is configured, migrations are applied and ingestion succeeds.
- B3, issuer fixed-income, crypto and international market prices are not connected.
- The CDB comparator uses user-supplied assumptions and simplified tax estimates; it does not model all product terms or tax exceptions.
- Portfolio and academy progress are local to the browser/device.
- The CVM batched enrichment reads at most 1,000 daily rows for the current result set; large class groups should be monitored for pagination needs before production.

## Release gate
A feature is production-ready only after source/license review, automated tests, integration tests, security/accessibility checks, operational monitoring and successful deployment validation.

## Version
0.9.4 — dashboard macro indicator integration and ranking typecheck fix.
