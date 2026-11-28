# Development status — 0.9.0

Updated: 2026-11-28

## Product objective
A standalone, Portuguese-language financial intelligence and education platform. It monitors real financial/economic information, explains investment products and risks, compares scenarios and supports hypothetical tracking. It is not a broker, custodian, order router or personalized investment-advice service. Data must carry source, reference date, freshness and licensing status; missing or stale values must never be disguised as current. The interface must be intuitive for beginners without sacrificing analytical depth.

## Implemented in code
- [x] Quantitative performance engine: cumulative and annualized price return, sample volatility, maximum drawdown, best/worst period, positive/negative periods, sample coverage and interpretation warnings (`lib/analytics/performance.ts`).
- [x] Comparable-asset ranking engine with explicit weighted metrics, min-max normalization, same-class/currency/benchmark grouping, freshness/license/history/coverage gates and exclusion ledger (`lib/analytics/market-ranking.ts`).
- [x] Automated unit tests for performance metrics, invalid observations, insufficient history, ranking comparability, exclusion rules and weights (`tests/performance.test.ts`, `tests/market-ranking.test.ts`).
- [x] Quantitative analytics methodology and guardrails documented (`lib/analytics/README.md`).
- [x] Shared provider-neutral market-data contract for equities, FIIs, funds, fixed income, crypto, ETFs, indices, FX, commodities and benchmarks, including explicit source/license, observation and retrieval timestamps, timezone, delay, quality and unavailable states (`lib/market-data/contract.ts`).
- [x] Unit tests for the shared market-data contract covering valid provenance, currency validation, unknown delay and future-dated observations (`tests/market-data-contract.test.ts`).
- [x] Contract and publication safeguards documented in `docs/MARKET_DATA_CONTRACT.md`.
- [x] `/glossary`: searchable plain-language financial glossary with 30+ concepts, category filters, examples and related terms.
- [x] `/watchlist`: local persistent watchlist for assets, categories and personal notes; explicitly separate from invested positions and market quotes.
- [x] Dashboard navigation and quick links updated to expose watchlist and glossary; build label advanced to 0.8.0.
- [x] Standalone Next.js 15 / React 19 / TypeScript project and responsive institutional visual system.
- [x] Dashboard with honest unavailable-data states for unconnected market feeds.
- [x] Banco Central SGS indicators: CDI annualized (4389), Selic target (432), IPCA (433), USD/BRL reference (1).
- [x] Historical macroeconomic chart and API for 1M, 3M, 6M, 1Y and 5Y.
- [x] Quantitative analysis laboratory with transparent scoring, explicit weights and missing-data coverage.
- [x] `/comparison`: interactive educational CDB CDI-linked vs prefixado calculator, estimated regressive IR and IOF, explicit assumptions.
- [x] `/academy`: 12 lessons across six tracks; local learning progress.
- [x] Academy lessons now integrate spaced-repetition self-assessment, next review dates and a due-review count, persisted locally (`components/academy/academy-library.tsx`).
- [x] `/portfolio`: hypothetical manual portfolio with local browser persistence.
- [x] Portfolio UI now displays HHI concentration and effective position count using only manually priced BRL positions (`components/portfolio/virtual-portfolio.tsx`).
- [x] `/funds`: CVM fund/class search interface with NAV, quota value, investor count and competence date when records exist.
- [x] CVM fund search now supports optional type, classification and situation filters with server-side validation (`components/funds/fund-search.tsx`, `app/api/funds/route.ts`).
- [x] Latest CVM subclass observations now aggregate only additive measures on the latest competence date; quota and investor count are withheld when multiple subclasses would make aggregation invalid (`lib/funds/latest.ts`).
- [x] `/api/funds`: server-side, read-only Supabase REST proxy using only the public anon key; bounded query and explicit unavailable/configuration states.
- [x] CVM ingestion worker `scripts/cvm_ingest.py`: official monthly ZIP download, streaming CSV parsing, current/legacy daily schema normalization, class/fund registry join, validation, batch deduplication, idempotent upsert and ingestion-run audit.
- [x] `database/003_cvm_public_read.sql`: read-only public policies for CVM-published tables; ingestion audit remains private.
- [x] GitHub Actions workflow for scheduled/manual ingestion of current month, previous month (re-presentations) and current fund/class registry.
- [x] `/api/funds/[cnpj]/history`: bounded historical query with date windows and read-only public Supabase key.
- [x] `lib/funds/history.ts`: date grouping and aggregation of additive measures only; NAV and flows may be aggregated across subclasses, quota values and investor counts are not.
- [x] `components/funds/fund-history.tsx`: fund historical charts for net asset value and daily net subscriptions/redemptions, with period selection, source and query timestamp.
- [x] Fund search guide explains NAV, quota value, investor count and report date in plain Portuguese.
- [x] Search results now have a distinct no-results state; the fund detail history is progressively disclosed instead of crowding the initial view.
- [x] Dashboard quick-start cards direct users to economy, funds and comparison.
- [x] Sidebar navigation grouped by user intent: Panel, Track, Analyze, Information and Learn.
- [x] `docs/UX_PRINCIPLES.md` documents plain language, progressive disclosure, units, freshness, accessibility and analytical safeguards.
- [x] Updated README, source register, product roadmap and product status.
- [x] Added glossary search/filter unit tests and mobile-responsive styling for the new user journeys.

## Validation performed in this environment
- [ ] Newly added quantitative analytics tests have been committed but not executed; full Vitest remains pending dependency-enabled CI.
- [x] Glossary search/filter behavior executed independently with Node assertions (5/5 checks passed).
- [x] TypeScript/TSX syntax transpilation diagnostics passed for 40 files.
- [x] CVM worker syntax compilation (`py_compile`).
- [x] 7 Python unit tests passed.
- [x] All 40 TypeScript/TSX files passed TypeScript transpilation syntax diagnostics.
- [x] `lib/funds/history.ts` passed strict standalone TypeScript type-check.
- [x] Fund-history aggregation scenario executed with Node assertions and passed.
- [ ] npm dependencies unavailable; `npm install --ignore-scripts --no-audit --no-fund` timed out again.
- [ ] Full TypeScript semantic check cannot complete because Next.js, React, Zod, Recharts, Vitest and Node type packages are not installed. A global `tsc` run confirmed missing dependencies; it is not a valid project typecheck.
- [ ] ESLint, Vitest suite and Next production build remain unverified.
- [ ] Supabase migrations and CVM ingestion have not been applied/run against a real project.
- [ ] Browser, mobile and WCAG 2.2 AA checks remain pending.

- [x] Hypothetical portfolio snapshot analytics: weights, concentration and effective number of positions, with mixed-currency warning (`lib/analytics/portfolio.ts`).
- [x] Shared weighted-return helper for synchronized asset returns.
- [x] Fixed-income scenario calculator for CDI-linked and fixed-rate estimates with simplified IOF/IR and explicit assumptions (`lib/fixed-income/scenarios.ts`).
- [x] SM-2-inspired spaced-repetition scheduling core with grade validation and due-date calculation (`lib/learning/spaced-repetition.ts`).
- [x] Provider-readiness endpoint that reports configured environment slots without exposing secrets (`/api/market-data/status`).
- [x] User-facing data-source transparency page at `/data-sources`, exposed in dashboard navigation; it distinguishes configured slots from verified provider health.
- [x] Unit tests added for portfolio, fixed-income and spaced-repetition engines (`tests/portfolio.test.ts`, `tests/fixed-income.test.ts`, `tests/spaced-repetition.test.ts`).
- [x] Unit tests cover safe aggregation of latest CVM observations across subclasses (`tests/fund-latest.test.ts`).

## In progress / deployment prerequisites
- [ ] Configure Supabase URL, anon key and server-only service-role key.
- [ ] Apply migrations 001, 002, 003 in order after reviewing target database.
- [ ] Run initial CVM registry and daily-report import; verify ingestion audit and sample rows.
- [ ] Configure GitHub Actions secrets and confirm scheduled/manual run.
- [ ] Run Next build, typecheck, lint, frontend tests and browser/accessibility checks in a dependency-enabled environment.

## Pending
- [ ] CVM detailed profile, peer groups, return analysis and flow analysis with correct total-return methodology. Search filters are now implemented; fund performance still requires a valid share-class time series and distribution adjustments.
- [ ] Add cash flows, time-weighted/money-weighted returns, benchmark attribution and tax lots to the portfolio UI; current concentration metrics use manually priced positions only.
- [ ] Add durable per-account review queue, adaptive diagnostics and scored assessment content; spaced repetition is now integrated locally as a self-assessment.
- [ ] Add verified provider health checks; the `/data-sources` UI and endpoint currently report environment-variable presence, not live source health.
- [ ] B3 equities, FIIs, ETFs, corporate actions, dividends and licensed historical/current prices.
- [ ] Fixed-income public reference curves and issuer-specific terms; comparator remains user-input only.
- [ ] International markets, FX, commodities and crypto feeds with rights review.
- [ ] Connect verified provider data to the ranking engine; the engine is implemented but no live market ranking is published until source, licensing and metrics are validated.
- [ ] News and official economic calendar.
- [ ] Auth, persistent cross-device watchlists/portfolio and account security.
- [ ] Portfolio benchmark, tax lots, cash flows and risk attribution.
- [ ] Expanded academy assessments, active recall, spaced repetition and learning diagnostics.
- [ ] WCAG 2.2 AA, security review, load/performance testing, observability and production deployment.

## Data and safety limitations
- BCB SGS is the only live public data source currently connected to the application.
- CVM ingestion code and read-only search interface are implemented, but no CVM data is displayed until Supabase is configured, migrations are applied and the worker succeeds.
- CVM reports are administrator-submitted and can be delayed/re-presented; source date must be shown for every observation.
- CVM daily NAV and flows are aggregated across subclasses for the history chart where rows share a class CNPJ. This is not a fund return calculation. Daily net flow is subscriptions minus redemptions.
- B3, equities, FIIs, international and crypto prices are not connected. No market quote or ranking is fabricated.
- The CDB comparator uses user-supplied rates and simplified tax assumptions; it does not model all issuer terms, fees, credit risk, FGC eligibility or legal/tax edge cases.
- Portfolio and academy progress remain local to the browser/device.

## Release gate
A feature is production-ready only after source/license review, automated tests, integration tests, security/accessibility checks, operational monitoring and successful deployment validation.

## Version
0.8.0 — expanded plain-language financial glossary (35 terms), accent-insensitive search and category filters, local watchlist with notes, dashboard integration and responsive UX.
