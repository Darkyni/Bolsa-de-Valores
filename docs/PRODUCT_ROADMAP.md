# Product roadmap — Finance Intelligence Platform

## Non-negotiable product principles
1. Information and education only: no brokerage, custody, money movement or order routing.
2. Every published observation must expose provider, reference timestamp/date, retrieval time, unit/currency and freshness state.
3. Never fabricate market values, historical observations, rankings, news or availability.
4. Distinguish real-time, delayed, end-of-day, indicative and historical data.
5. Verify licenses and redistribution permissions before publishing third-party market data.
6. Quantitative rankings must publish their methodology, coverage, sample window and limitations.
7. Comparisons must normalize periods, costs, taxes and liquidity where the data supports it; otherwise state what is missing.
8. Protect personal data, use least-privilege database access and keep provider secrets server-side.
9. Accessibility, responsive behavior, auditability and operational reliability are release requirements.

## Product domains
- Global overview: Brazilian and international benchmarks, FX, rates, commodities and crypto.
- Asset intelligence: equities, FIIs, funds, ETFs, fixed income and digital assets.
- Quantitative analysis: returns, risk, volatility, drawdown, liquidity, fees, benchmark excess and valuation context.
- Decision tools: scenario simulator, after-tax comparator, watchlists and hypothetical portfolio.
- Information: sourced news, official economic calendar, corporate events and disclosures. (BCB official news feed and published Copom dates implemented; other calendars and official sources pending)
- Academy: beginner-to-advanced tracks, active recall, spaced repetition, exercises, glossary and learning diagnostics.

## Delivery sequence
- Foundation: design system, application shell, data contracts and source registry. (implemented)
- Macro intelligence: BCB indicators and historical charts. (implemented; storage and monitoring pending)
- Learning and personal tools: academy, manual-input comparator and local virtual portfolio. (implemented as first version)
- CVM funds: registry/daily ingestion workers, read-only search, optional type/classification/situation filters, historical charts and subclass-safe latest metrics. Latest daily metrics are now fetched in one batched request for the visible result set; Supabase configuration, migrations and first ingestion remain pending.
- B3 instruments: dedicated /equities and /fiis module pages and navigation implemented; equities, FIIs, ETFs, corporate actions and licensed quote/history feed remain pending provider/license.
- Fixed income: /fixed-income module page, existing manual-input CDB comparison and shared scenario calculator implemented; public bond references, product terms and issuer data pending.
- Crypto: /crypto module page and provider-status wiring implemented; multi-provider quotes, currency conversion, history and source reconciliation pending. International markets remain pending.
- Research layer: reusable price-performance and risk metrics plus an eligibility-gated, explainable ranking engine. (core implemented; provider integration, peer-group datasets, screeners and portfolio risk attribution remain pending)
- Portfolio analytics: concentration and effective positions integrated into local portfolio UI; cash flows, time-weighted/money-weighted returns, tax lots and benchmark attribution pending.
- Learning intelligence: SM-2-inspired spaced-repetition self-assessment integrated into academy lessons with local due dates; durable account sync, scored diagnostics and adaptive assessment pending.
- Fixed-income calculations: shared CDI-linked and fixed-rate scenario calculator with simplified taxes and disclosed assumptions. (core implemented; issuer-specific terms and public curve integrations pending)
- Provider readiness: endpoint and /data-sources transparency page report configured slots without exposing secrets. (implemented; live health, source license and data validation pending)
- Production: auth, cloud persistence, jobs, alerting, observability, security/accessibility audit and deployment. (pending)

## Current implementation focus — 0.9.3
- Reduce request fan-out in the CVM search: one daily-observation request enriches up to 12 visible classes rather than one request per class.
- Normalize class CNPJs before grouping and keep observations from different classes isolated.
- Preserve the latest competence per class and withhold non-additive quota/cotista totals across multiple subclasses.
- Add tests for batched grouping, formatted CNPJs, invalid IDs and independent class summaries.
- Continue to label metrics unavailable when the daily-report source fails; cadastral search remains usable.

## Release gates
- Automated typecheck, tests, lint and production build.
- Verify Supabase migrations and ingestion in a dedicated project.
- Validate source freshness, schema changes, licensing and redistribution rights.
- Browser, responsive, accessibility, security and deployment checks.
- Keep the pull request unmerged until the release gates pass and the owner explicitly authorizes merge.
