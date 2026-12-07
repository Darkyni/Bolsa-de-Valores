# Krypton Adaptive Intelligence

Status: foundation, RAG/news intelligence, hypothesis proposals and governed paired-benchmark workflow implemented; runtime activation and broader execution infrastructure pending
Product: Krypton — Fortaleza da Solidão
Placement: inside the existing Krypton application (not a separate product or Supabase project)
Initial specialization: general intelligence

## Product intent

Build an evidence-oriented, tool-using intelligence layer inside Krypton. It researches, organizes knowledge, formulates testable hypotheses, runs controlled experiments, evaluates outcomes, records errors and proposes bounded improvements.

The system must not claim that it has retrained itself or improved unless an evaluation dataset, baseline, candidate, metric, sample size and reproducible result support that claim.

## Existing repository constraints

- Existing application: Next.js App Router, React 19, TypeScript, Supabase SSR and Vitest.
- Existing financial intelligence modules and quantitative analysis endpoint must remain intact.
- Existing product identity is Krypton / Fortaleza da Solidão.
- Use the existing Bolsa de Valores Supabase project only after confirming its identity and migration state. Do not create another Supabase project.
- Do not change the existing Investor schema or the open Investor redesign PR as part of this work.
- Keep model-provider credentials server-side. Never expose service-role keys or model API keys through NEXT_PUBLIC_*.

## Target architecture

### 1. Krypton Intelligence Core
The orchestration boundary. Accepts a user objective, selects an approved workflow, tracks state and returns sourced outputs. It does not have unrestricted shell, database or deployment access.

### 2. Research layer
Current implementation: approved RSS/Atom feeds, exact HTTPS host allowlist, per-source intervals, bounded ingestion, URL deduplication, metadata/description extraction, source/run audit and authenticated PostgreSQL full-text retrieval. The Research Agent can retrieve private memory/news evidence and record source manifests with citation auditing. Broad web search, general public API connectors and user-authorized file retrieval remain future work. Every evidence item records source identity, retrieval timestamp, publication/reference date when known and verification status. Conflicting evidence is preserved rather than silently overwritten.

### 3. Knowledge and memory
Separate durable facts, concepts, procedures, decisions, source notes and experiment outcomes. Memory entries have provenance, confidence, verification state, timestamps, expiry where relevant and owner/workspace scope. Retrieval must surface source and freshness, not merely a generated answer.

Initial database search uses PostgreSQL full-text indexing. News entries are linked idempotently to memory source notes and remain unverified. Semantic/vector retrieval is a later, separately validated addition because embedding model dimensions, cost, retention and extension availability must be decided explicitly.

### 4. Reasoning and hypothesis registry
Convert uncertain claims into testable hypotheses with explicit predictions, assumptions, confidence before testing and a status. Distinguish observation, inference, hypothesis and recommendation.

### 5. Experiment runner
Implemented first slice: a human-approved, preregistered benchmark protocol records the hypothesis, metric, baseline/candidate versions and dataset reference. Results are submitted after an external controlled run and evaluated as paired observations. Minimum sample size is 30 distinct cases. The preregistered dataset manifest receives a canonical SHA-256 digest; result records retain the normalized paired observations and their own SHA-256 digest, so later changes to the stored manifest or submitted scores are detectable. These hashes provide artifact integrity checks, not proof that an external dataset is authentic or that the external run followed the protocol. This API does not execute code or launch jobs. Implemented bounded deterministic task research_citation_compliance_v1: scores precision of all citation-like identifiers (including unknown IDs) against the case allowlist and required section coverage for paired baseline/candidate outputs, without model calls, network access or arbitrary code execution. Its API validates experiment ownership and the preregistered manifest before scoring up to 100 cases. Each score run is appended to the existing owner-scoped audit log with task version, dataset digest, normalized paired observations, per-case breakdowns and a canonical SHA-256 digest. The evaluation endpoint requires the exact persisted score-run ID and rejects changed observations or a mismatched dataset digest. This reuses the existing append-only audit table and does not require a new production schema migration. This is a compliance proxy, not a semantic truth or factual-grounding evaluator. Implemented: deterministic error taxonomy for citation precision and section coverage; evaluation regressions or structural gaps can create a pending-review improvement proposal with measured baseline/candidate means, scope, expected benefit and risks. Proposals are linked to the score artifact and remain subject to explicit human approval. Remaining: isolated execution workers, signed/immutable dataset manifests, random seeds, semantic evaluation with calibrated judges and richer experiment types. Untrusted generated code must never execute in the Next.js request process or with production secrets.

### 6. Evaluation and error analysis
Use task-specific metrics and a held-out evaluation set. Track baseline versus candidate, sample size, confidence intervals where appropriate, regressions, data leakage checks and known limitations. The paired benchmark evaluator computes mean score difference and win rate, and uses a two-sided 95% Student-t confidence interval for paired differences (tabulated critical values through 30 degrees of freedom and a Cornish–Fisher approximation above that). It returns insufficient/inconclusive states instead of manufacturing a winner; inference still assumes independent, representative cases. LLM self-critique is diagnostic input, not proof of correctness.

### 7. Improvement governance
The system may generate proposals for prompt, retrieval, tool configuration, evaluation, model configuration or code changes. Proposals remain pending until human review. Production deployment, database migrations, security-policy changes, permission changes, purchases and external side effects require explicit approval. Every promotion is versioned, tested and reversible.

### 8. Observability and audit
Record runs, source manifests, model/provider/version, latency, token/cost metadata, errors, evaluation outcomes, approvals and rollback references. Do not log secrets or unnecessary sensitive user content.

## Continuous improvement loop

1. Define task and success metric.
2. Retrieve current knowledge and sources.
3. Produce an answer or candidate method with uncertainty.
4. Register hypothesis when a claim is testable.
5. Run a reproducible experiment against a baseline.
6. Evaluate on held-out examples and inspect regressions.
7. Record the error taxonomy and lessons.
8. Create an improvement proposal.
9. Obtain human approval for consequential changes.
10. Deploy a versioned change and monitor it; roll back if quality degrades.

The loop may improve prompts, retrieval, tool selection, routing and evaluation configuration without model-weight training. Fine-tuning is a later optional capability, only after data rights, privacy, dataset quality, compute cost and measurable benefit are established.

## Initial persistence model

Migrations 014_krypton_adaptive_intelligence.sql and 015_krypton_adaptive_intelligence_fk_hardening.sql introduce and harden:
- krypton_ai_workspaces
- krypton_ai_memory_items
- krypton_ai_research_runs
- krypton_ai_hypotheses
- krypton_ai_experiments
- krypton_ai_evaluations
- krypton_ai_improvement_proposals
- krypton_ai_audit_events

All tables are private to the authenticated owner through RLS. Evaluation and audit rows are append-only for authenticated clients. No anonymous access is granted. Migrations 014 and 015 were applied to the existing Supabase project named Bolsa de Valores. News and source-scheduling migrations 016–020 were subsequently applied and their columns, constraints and RLS state were verified. All eight tables were verified with RLS enabled; anonymous SELECT privileges are absent, authenticated SELECT privileges are present, and the composite foreign-key delete actions were verified. Data API schema exposure and authenticated end-to-end access still require runtime verification.

## Delivery phases

### Phase 0 — repository and environment audit
- Confirm active base branch, app stack, existing routes, open PRs and current migrations.
- Confirm Supabase project identity and migration history before applying SQL.
- Confirm model provider, budget limits, permitted research sources and data retention policy.

### Phase 1 — foundation (implemented in this branch)
- Persist workspaces, memory, research runs, hypotheses, experiments, evaluations, proposals and audit events.
- Add an authenticated intelligence workspace in the existing app.
- Add server-only OpenAI-compatible provider abstraction, explicit opt-in and unavailable state until credentials are configured.
- Add paired benchmark evaluation, source authorization, cron authentication and provider/agent tests.

### Phase 2 — research and retrieval (partially implemented)
- RSS/Atom source registry, source scheduling controls, bounded feed ingestion, provenance and deduplication.
- Authenticated RAG over PostgreSQL full-text indexes for memory and news.
- Evidence manifests and generated-citation audit.
- Remaining: broad external search connectors, document ingestion and embeddings/vector retrieval.
- Hypothesis generation uses only the stored research summary/evidence; confidence is subjective and uncalibrated, and does not constitute verification.

### Phase 3 — hypothesis and experiment governance (first slice implemented)
- Hypothesis Agent creates up to five proposed, evidence-linked hypotheses from a completed research run.
- Human approval moves a proposed hypothesis to testing and creates a preregistered benchmark protocol with metric, baseline/candidate versions and dataset reference.
- Paired results are submitted manually; evaluator requires at least 30 distinct cases, stores the normalized observations, canonical SHA-256 digests for the preregistered dataset manifest and result artifact, Student-t 95% confidence interval for paired differences and win rate, and classifies candidate better / baseline better / inconclusive. Hashes detect later artifact changes but do not authenticate external dataset provenance.
- No arbitrary code execution, autonomous experiment launch or automatic promotion is enabled.

### Phase 4 — isolated tool use and execution (partially implemented)
- Implemented: canonical SHA-256 dataset-manifest digest at preregistration, normalized score-run digest persisted in append-only audit events, and normalized result-artifact digest at evaluation; stored paired observations support later reproduction of the calculation.
- Implemented: block evaluation if the persisted dataset manifest no longer matches its preregistered digest.
- Implemented: first versioned deterministic benchmark task and authenticated score endpoint, with bounded inputs, persisted per-case score artifacts, exact artifact verification before evaluation and no code execution.
- Pending: typed tools with least privilege and per-tool authorization; isolated execution workers, quotas, timeouts and immutable dataset snapshots with verified provenance; benchmark jobs and versioned baseline execution.

### Phase 5 — controlled adaptation (first slice implemented)
- Implemented: deterministic error taxonomy for citation precision and required-section coverage, with baseline/candidate regression detection.
- Implemented: create pending-review improvement proposals from benchmark findings, linked to the score-run artifact and stored in the existing owner-scoped proposal table.
- Implemented: proposal UI clearly shows rationale, scope, expected benefit, risk and review status, with authenticated approve/reject actions recorded in the audit log; a persistent inbox on the Intelligence hub reloads the latest 12 proposals after navigation/relogin. Approval records authorization for a future controlled implementation but does not itself change prompts, models or code. A separate lifecycle endpoint records implementation and rollback references only when they point to a HTTPS pull request or commit in the existing Bolsa-de-Valores repository; it records the human action and never runs or deploys code.
- Implemented: explicit implementation/rollback lifecycle tracking with a repository-scoped PR/commit reference, conditional state transitions and audit compensation if the audit write fails. This is bookkeeping only; it does not execute a deployment or rollback.
- Remaining: broader error taxonomy, actual controlled implementation workflow after approval, staged rollout, monitoring and automated rollback orchestration.
- Optional fine-tuning only if justified by evaluation.

## Non-negotiable safeguards

- No autonomous production code deployment.
- No unrestricted shell, filesystem, SQL or network access for the model.
- No access to private investor records unless the user explicitly invokes a feature that needs them and authorization is verified.
- No model-generated market facts presented as live data.
- No fabricated sources, citations, prices, test results or evaluation metrics.
- No training on user content without an explicit, documented opt-in and applicable data rights.
- No self-reported accuracy; report measured metrics and evaluation scope.
- Fail closed when auth, source verification, budgets or permission checks fail.

## First release acceptance criteria

- Authenticated user can create and access only their own workspace records.
- Research run can store objective, source manifest, findings, limitations and terminal status.
- Hypothesis can be linked to research and experiment.
- Evaluation records are append-only and include evaluator version and sample size.
- Improvement proposal requires explicit review before implementation.
- No model provider secret or service-role key appears in browser bundles or logs.
- Unit, integration, RLS and build checks pass.
- No production deployment or migration is claimed until verified.


## Current operational limits

- The GitHub Actions workflow checks every five minutes on a best-effort schedule; each invocation handles at most one due feed and one pending article. A source's configured interval is a minimum polling target, not a guarantee of completion at that exact interval.
- The optional model adapter is disabled unless `KRYPTON_LLM_ENABLED=true` and a server-side OpenAI-compatible endpoint/model are configured. Ollama is suitable for local development; a developer's localhost is not reachable from Vercel.
- Research generation is capped at five runs per ten minutes and twenty per workspace per rolling 24 hours. News analysis is capped at 48 successful analyses per rolling 24 hours.
- Only Research and optional News Intelligence have execution paths. The remaining specialist roles are registry entries, not autonomous agents.
- News analysis uses feed metadata/descriptions, not full articles. It extracts claims but does not independently verify them. No model-weight training or autonomous self-modification exists.


## Atomic benchmark finalization

Benchmark finalization now runs through `public.krypton_finalize_benchmark_evaluation` in a single PostgreSQL transaction. The function verifies `auth.uid()` against the supplied owner, locks the claimed benchmark row, and atomically inserts the evaluation, completes the experiment, updates the linked hypothesis, optionally creates a pending-review improvement proposal, and writes the audit events. Any database error rolls back the entire finalization transaction.

The function is `SECURITY INVOKER`, uses an empty search path with schema-qualified relations, and is executable only by `authenticated`. Existing owner-scoped RLS policies remain in force. The API resets a claimed experiment to `planned` if the RPC fails, so a failed finalization can be retried without leaving an evaluation or audit fragment.

The proposal remains `pending_review`; this transaction does not approve or execute proposed code. The RPC was installed and its execute privileges were checked in the intended Supabase project. A full authenticated end-to-end transaction test still depends on running the workflow against a real signed-in test workspace.


## Conversational interface and persistent history (added 2026-12-07)

- Added authenticated `GET/POST /api/intelligence/chat` and a responsive chat interface on the existing Intelligence hub.
- Conversation turns reuse the existing owner-scoped `krypton_ai_research_runs` store. Each turn records the user message, assistant answer, model identifier, evidence manifest, citation audit, status and timestamp. No parallel chat database or new Supabase project is created.
- Follow-up prompts include a bounded recent conversation context. Retrieval is scoped to the signed-in user's workspace and searches the existing private memory and archived news using PostgreSQL full-text search.
- Chat generation is explicitly disabled when `KRYPTON_LLM_ENABLED`, `KRYPTON_LLM_BASE_URL` or `KRYPTON_LLM_MODEL` are missing. The API returns a configuration error rather than simulating an answer.
- Usage caps: 15 messages per 10 minutes and 60 per 24 hours per workspace, counting research-run activity. Each request requires an authenticated user and an active workspace owned by that user.
- The provider message type now supports assistant turns. A unit test verifies that prior assistant context is preserved in the OpenAI-compatible request.
- Runtime smoke tests of authenticated chat remain pending because the preview deployment is protected by Vercel SSO and no authenticated browser session is available in this execution context. A real provider key is also not configured in the Vercel project.

## Database performance hardening (added 2026-12-07)

- Added migration `20261207130000_krypton_fk_covering_indexes.sql` with additive covering indexes for unindexed foreign-key relationships in the Investor and Krypton public tables.
- Applied to Supabase project `eckyuuwvwaeanrdmrupa` as migration `krypton_fk_covering_indexes`.
- Verification query against `pg_constraint` and `pg_index` returned zero remaining public foreign keys without a leading covering index.
- Supabase performance advisor no longer reports `unindexed_foreign_keys`; it still reports unused indexes, which are informational and should be observed over representative production workload before considering removal.
- Supabase security advisor still reports leaked-password protection disabled. No available connected action can change that Auth setting; enable it in Supabase Dashboard → Authentication → Settings → Password Security.

## Current activation blockers

- The Vercel project contains the Supabase URL/key for Production and Preview, but does not contain `KRYPTON_LLM_ENABLED`, `KRYPTON_LLM_BASE_URL`, `KRYPTON_LLM_MODEL` or `KRYPTON_LLM_API_KEY`. Generation, hypothesis creation and AI news analysis remain unavailable until a provider is selected and configured with server-only credentials.
- Preview deployment protection currently blocks automated runtime inspection with a Vercel SSO redirect. Do not disable deployment protection to bypass this; use an authenticated session or approved Vercel trusted-source workflow.


## Model usage telemetry (added 2026-12-07)

- The OpenAI-compatible provider adapter extracts prompt, completion and total token counts when the upstream provider returns standard usage metadata.
- Chat, research, hypothesis generation and news-analysis audit events persist the reported usage alongside the model identifier.
- Authenticated `GET /api/intelligence/usage?workspaceId=...` aggregates the last 30 days of owner-scoped model events and token counts. The Intelligence hub displays requests, input/output tokens and per-model totals.
- Providers that omit usage metadata are counted as unmetered requests. The dashboard intentionally does not estimate USD cost because pricing differs by provider, model, cache tier and token type; no price is fabricated.


## Zero-cost operating mode

When no external model provider is configured, the authenticated chat remains available in `free_evidence` mode. It performs owner-scoped PostgreSQL full-text retrieval over the user's existing memory and news records, then displays the retrieved source excerpts and identifiers. It does not generate a semantic synthesis, browse the live web, or claim model reasoning. This mode requires no model API key and creates no model-provider usage charges; it still consumes the existing Supabase database quota. If a model provider is later enabled, it is an optional enhancement and must remain explicitly configured by an administrator. No paid provider, gateway, credit purchase, or subscription is required for the free mode.
