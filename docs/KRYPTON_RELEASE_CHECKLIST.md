# Krypton — release readiness checklist

Last reviewed: 2026-12-07  
Release branch: `feat/krypton-adaptive-intelligence-foundation`  
Pull request: [#38](https://github.com/Darkyni/Bolsa-de-Valores/pull/38)  
Preview: [latest branch deployment](https://bolsa-de-valores-r4r4uj03g-orbita-edde.vercel.app)  
Production project: existing Vercel project `bolsa-de-valores`  
Database: existing Supabase project `eckyuuwvwaeanrdmrupa`

This checklist distinguishes code readiness from live runtime verification. A green build alone is not proof that authenticated production workflows have been exercised.

## Implemented on the release branch

- [x] Preserve the existing repository, Vercel project, Supabase project and Investor schema.
- [x] Keep model generation disabled unless explicitly configured; no paid provider or API key is required.
- [x] Provide an authenticated, owner-scoped free chat mode based on PostgreSQL full-text retrieval of stored memory and news.
- [x] Provide a free research mode that displays retrieved source excerpts rather than pretending a language model synthesized them.
- [x] Preserve source identifiers, verification status and explicit limitations; do not invent live web research or factual verification.
- [x] Persist chat and research runs in existing owner-scoped tables and audit events.
- [x] Provide authenticated manual RSS/Atom collection per source, with owner validation and per-user rate limits.
- [x] Add native daily Vercel Cron entries for market-data cache warming and news collection, reusing the existing production `CRON_SECRET`; no extra paid scheduler or new secret is required.
- [x] Bound scheduled news ingestion to five due sources per run, with HTTPS allowlisting, blocked redirects, payload limits and timeouts.
- [x] Replace the five-minute market-data GitHub Actions cache warmer with a daily native Vercel Cron; market-data APIs remain independently refreshable on demand within provider/cache limits.
- [x] Add unit tests for free evidence responses and preserve existing provider, feed, cron and benchmark tests.
- [x] Add regression coverage for malformed numeric XML entities; invalid entities no longer abort parsing of the entire feed.
- [x] Apply additive database indexes to the existing Supabase project and verify zero uncovered public foreign keys.
- [x] Verify RLS enabled on the 20 Investor/Krypton tables audited and no anonymous SELECT grants in that audit.
- [x] Keep improvement proposals human-reviewed; no arbitrary code execution, automatic promotion, trade orders or custody.

## Validation evidence

- [x] GitHub Quality gates #1510 passed: TypeScript, unit tests, ESLint, dependency security threshold and production build.
- [x] GitHub Quality gates #1516 passed on PR head `24cb220060e49fb4a079db44061445f1a51763d1`, including the RSS/Atom parser regression test.
- [x] Vercel Preview deployment `dpl_3S8UfPR2w8AbFcCpyVL5NyXiye91` reached READY for commit `24cb220060e49fb4a079db44061445f1a51763d1`.
- [x] Preview build compiled all 30 static pages and the dynamic API routes, including Intelligence, Investor, market data and cron endpoints.
- [ ] Run authenticated end-to-end smoke tests. Preview SSO protection remains enabled, and no authenticated test session was available to the automation.
- [ ] Verify the daily Krypton Cron is registered after a Production deployment and run one authenticated collection cycle.
- [ ] Verify login, logout, password reset, Investor CRUD, portfolio valuation, export/import and news collection in a real authenticated browser session.

## Required external release gates

- [ ] Enable Supabase Auth leaked-password protection in Authentication → Settings → Password Security. The current Supabase issue report still identifies this as the only warning-level issue.
- [ ] Complete authenticated end-to-end smoke tests with an authorized test account. Do not bypass RLS or deployment SSO and do not use the production service-role key in Preview.
- [ ] Review the live financial market-data provider status and resolve any provider-specific authentication or quota failures before presenting those data feeds as operational.
- [ ] Obtain explicit approval to merge PR #38 and deploy to the existing Production project.

## Free-tier operating constraints

- No hosted LLM is configured. Chat and research remain usable through deterministic retrieval and source excerpts; generative synthesis, model-created hypotheses and model-based news analysis remain disabled.
- The Vercel Hobby cron is daily, not minute-by-minute. Manual news collection is available per source; market-data APIs also refresh on demand. The scheduler is best-effort and should not be represented as real-time monitoring.
- Supabase and Vercel free quotas still apply. The application must not purchase credits, upgrade plans, or create paid resources automatically.
- Vercel's Hobby plan is intended for personal, non-commercial use. Confirm plan eligibility against the actual use of the site before a public commercial launch.

## Known product-scope limitations (not silently represented as complete)

- Semantic embeddings/vector search and broad live web search are not included in this zero-cost release.
- Cross-source fact verification and automatic contradiction resolution are not implemented; ingested articles remain `unverified`.
- The eight specialist roles are registered, but only the evidence-based Research entrypoint is available without a model. Other model-dependent agents remain disabled.
- Deterministic benchmark tasks evaluate the defined citation/structure proxy; they do not establish general intelligence, factual truth or autonomous self-improvement.

## Release decision

The branch is code-ready according to the current automated checks and has a successful Preview build, but it is not production-release-ready until the external gates above are completed. No production merge, migration with destructive effects, plan upgrade or paid service activation is authorized by this checklist.
