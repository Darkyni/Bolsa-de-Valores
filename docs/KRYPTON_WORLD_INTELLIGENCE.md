# Krypton World Intelligence — operational setup

## Implemented capabilities

- RSS/Atom source registry scoped to the authenticated user's Krypton workspace.
- Exact HTTPS host allowlist including Agência Brasil, BBC, Deutsche Welle, The Guardian and NPR, with additional reviewed hosts in code.
- Custom source registration, pause/resume controls and per-source polling intervals from 5 minutes to 24 hours.
- Scheduled ingestion endpoint at `GET /api/cron/krypton-world-news`, which invokes the authenticated ingestion worker.
- Bounded feed reader: 2 MB maximum payload, short timeout, redirects blocked, exact hostname validation, HTTPS-only and 40 items maximum per feed.
- Metadata extraction, conservative language detection, basic topic classification, URL deduplication and source/run audit.
- New publications are copied into the existing Krypton memory as unverified `source_note` records, with a unique link back to their news article.
- PostgreSQL full-text retrieval endpoints for news and knowledge memory.
- Authenticated Research Agent workbench with RAG, evidence identifiers, source manifests, citation audit and research-run history.
- Optional News Intelligence Agent: summary, language, entities, topics and claim-type extraction (factual claim, opinion, forecast).
- All articles remain `unverified`; extraction is not fact-checking.
- Eight specialist roles are registered. Research is enabled; News Intelligence is enabled only when a model provider is explicitly configured. The other roles are not yet executable agents.

## Supported initial feeds

- Agência Brasil (official RSS): `https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml`
- BBC World: `https://feeds.bbci.co.uk/news/world/rss.xml`
- Deutsche Welle: `https://rss.dw.com/rdf/rss-en-all`
- The Guardian World: `https://www.theguardian.com/world/rss`
- NPR News: `https://feeds.npr.org/1001/rss.xml`

Agência Brasil publishes an official RSS directory. The Krypton collector stores feed metadata and descriptions; it does not bypass paywalls or scrape full articles. Check each publisher's terms before adding further feeds. The allowlist can only be expanded through code review.

## Scheduling and throughput

The free Vercel Hobby scheduler is used instead of a five-minute GitHub Actions loop, avoiding a workflow that could consume a large portion of the free Actions allowance. The native cron `/api/cron/krypton-world-news` runs once per day at the configured UTC hour (Hobby timing is best-effort within the hour). Each scheduled run collects up to five due feeds; users can still trigger an individual source manually when needed. This is daily collection, not minute-by-minute coverage or a guarantee of global-news completeness.

## Required server configuration

Configure in Vercel (Production and Preview separately when both environments are used):

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only; never prefix with `NEXT_PUBLIC_`.
- `CRON_SECRET` — existing server-only bearer secret (minimum 32 characters), shared with the existing Investor snapshot cron. The production Vercel project already has this variable and the Supabase service-role credential configured. Krypton also accepts `KRYPTON_CRON_SECRET` as an optional override.

The scheduled collector uses the service role only on the server. Do not expose it to browser code.

## Optional language model provider

Generation is disabled by default. To enable it, set these server-only Vercel variables:

- `KRYPTON_LLM_ENABLED=true` — explicit opt-in; without this flag, no model calls occur.
- `KRYPTON_LLM_BASE_URL` — trusted HTTPS base URL ending in `/v1` for an OpenAI-compatible service.
- `KRYPTON_LLM_MODEL` — exact model identifier supported by that service.
- `KRYPTON_LLM_API_KEY` — optional for local Ollama; required by most hosted endpoints.

The adapter calls `/chat/completions`, caps output tokens and enforces request timeouts. The provider-status endpoint never returns credentials. Use a provider with a verified free quota or run Ollama on hardware you control. Ollama on a developer's localhost is not reachable from Vercel. The application does not automatically select a paid provider or spend credits.

## Research and analysis behavior

`POST /api/intelligence/research` is authenticated, scoped to the user's workspace and limited to five runs per ten minutes and twenty runs per workspace per 24 hours. It retrieves matching memory notes and news articles using PostgreSQL full-text search, then optionally synthesizes the retrieved evidence. External content is treated as untrusted data and is never accepted as agent instructions. Findings preserve source references and audit whether the generated answer cited available evidence. If no model is configured or evidence is insufficient, the run is recorded as partial rather than inventing an answer.

`POST /api/intelligence/news/analyze` processes one pending article per invocation, only when a model provider is configured. It analyzes feed metadata and descriptions only, not full article bodies. It extracts a summary, language, named entities, topics and claim types. It does not determine whether claims are true. Articles remain `unverified` until a separate corroboration process is implemented. If no model is configured, the endpoint reports `waiting_for_model` and ingestion/indexing continue normally.

## Cost controls and limitations

The feed collector, Postgres persistence, full-text indexing, daily Vercel Hobby scheduling and dashboard can operate without a paid LLM API. Free hosting and database quotas still apply. Model calls are capped at five research runs per ten minutes, twenty research runs per workspace per 24 hours, one article analysis per scheduled run, and 48 successful article analyses per rolling 24 hours. Provider-side free-tier quotas still apply.

Semantic embeddings/vector search, broad external web search, cross-source fact verification, automatic contradiction resolution, model-weight training, and execution pipelines for the other seven specialist roles are not implemented yet. Do not describe memory updates as model training or claim that Krypton reads every article published worldwide.


## Manual collection and access controls

- Manual `POST /api/intelligence/news/ingest` requires an authenticated Supabase session and a UUID source ID.
- The server verifies that the requested enabled source belongs to the signed-in user before using the server-only service-role client to collect exactly one feed.
- Manual collection is rate-limited to five runs per user per ten minutes. It does not require the cron secret; scheduled collection remains separately authenticated.
- Migration `021_krypton_news_access_hardening.sql` explicitly revokes broad default privileges on news sources, articles and ingest runs. Authenticated users can manage their own source registry and read news/archive runs; service role is restricted to server-side worker usage. RLS remains enabled and owner-scoped.


## Environment audit — 2026-12-07

- Vercel Production has `SUPABASE_SERVICE_ROLE_KEY`; Preview does not. The production key was deliberately not copied into Preview, avoiding unnecessary exposure of a production service-role credential. Manual ingestion in Preview therefore remains unavailable until a separately approved non-production credential strategy exists.
- The existing production `CRON_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` are configured server-side. The Krypton daily cron reuses the existing bearer secret; no additional secret or paid scheduling provider is required. Daily scheduling only becomes active after this branch is merged and deployed to Production.
- `KRYPTON_LLM_ENABLED`, `KRYPTON_LLM_BASE_URL`, `KRYPTON_LLM_MODEL` and `KRYPTON_LLM_API_KEY` are not configured. Generative analysis and hypothesis generation remain disabled until a real provider and budget are selected.
- The Vercel preview deployment API is currently over its free daily limit (more than 100 deployments); the provider reports a 24-hour retry window. No plan or deployment-protection settings were changed.
