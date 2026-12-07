# Krypton World Intelligence — operational setup

## Implemented capabilities

- RSS/Atom source registry scoped to the authenticated user's Krypton workspace.
- Exact HTTPS host allowlist including Agência Brasil, BBC, Deutsche Welle, The Guardian and NPR, with additional reviewed hosts in code.
- Custom source registration, pause/resume controls and per-source polling intervals from 5 minutes to 24 hours.
- Scheduled ingestion endpoint at `POST /api/intelligence/news/ingest`.
- Bounded feed reader: 2 MB maximum payload, short timeout, redirects blocked, exact hostname validation, HTTPS-only and 40 items maximum per feed.
- Metadata extraction, conservative language detection, basic topic classification, URL deduplication and source/run audit.
- New publications are copied into the existing Krypton memory as unverified `source_note` records, with a unique link back to their news article.
- PostgreSQL full-text retrieval endpoints for news and knowledge memory.
- Authenticated Research Agent workbench with RAG, evidence identifiers, source manifests, citation audit and research-run history.
- Optional News Intelligence Agent: summary, language, entities, topics and claim-type extraction (factual claim, opinion, forecast).
- All articles remain `unverified`; extraction is not fact-checking.
- Eight specialist roles are registered. Research has a retrieval path without a model; News Intelligence and Hypothesis generation require an explicitly configured model provider. The remaining five roles are not yet executable agents.

## Supported initial feeds

- Agência Brasil — Economia: `https://agenciabrasil.ebc.com.br/rss/economia/feed.xml`
- Agência Brasil — Últimas notícias: `https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml`
- BBC World: `https://feeds.bbci.co.uk/news/world/rss.xml`
- Deutsche Welle: `https://rss.dw.com/rdf/rss-en-all`
- The Guardian World: `https://www.theguardian.com/world/rss`
- NPR News: `https://feeds.npr.org/1001/rss.xml`

Agência Brasil publishes an official RSS directory. The Krypton collector stores feed metadata and descriptions; it does not bypass paywalls or scrape full articles. Check each publisher's terms before adding further feeds. The allowlist can only be expanded through code review.

## Scheduling and throughput

The GitHub Actions workflow `.github/workflows/krypton-world-news.yml` checks every five minutes on a best-effort schedule. GitHub may delay scheduled jobs, and scheduled workflows run from the repository's default branch. Automatic scheduling therefore begins only after the PR is merged into the default branch. A manual `workflow_dispatch` run can be used on a selected branch once secrets are configured.

Each scheduled invocation collects at most one due source and analyzes at most one pending article. The collector selects sources whose configured polling interval has elapsed. With many sources, the actual refresh time for each source depends on the number of due feeds and the scheduler's execution availability. This is not a guarantee of minute-by-minute or universal global-news coverage.

## Required server configuration

Configure in Vercel (Production and Preview separately when both environments are used):

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only; never prefix with `NEXT_PUBLIC_`.
- `KRYPTON_CRON_SECRET` — random secret of at least 32 characters for scheduled jobs.

Add GitHub Actions repository secrets:

- `KRYPTON_INGEST_URL` = deployed URL ending in `/api/intelligence/news/ingest`.
- `KRYPTON_CRON_SECRET` = exactly the same secret configured in Vercel.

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

The feed collector, Postgres persistence, full-text indexing, GitHub Actions scheduling and dashboard can operate without a paid LLM API. Free hosting and database quotas still apply. Model calls are capped at five research runs per ten minutes, twenty research runs per workspace per 24 hours, one article analysis per scheduled run, and 48 successful article analyses per rolling 24 hours. Provider-side free-tier quotas still apply.

Semantic embeddings/vector search, broad external web search, cross-source fact verification, automatic contradiction resolution, model-weight training, and execution pipelines for the other seven specialist roles are not implemented yet. Do not describe memory updates as model training or claim that Krypton reads every article published worldwide.


## Database access hardening

Migrations 018, 020 and 021 link archived items to their memory notes, store source polling intervals, and restrict the news tables to their intended roles. RLS remains enabled and owner-scoped. Anonymous access is revoked; authenticated users can manage their own source registry but can only read archived articles and ingestion runs. The service role is used only by server-side workers.


## Manual collection

An authenticated workspace owner can use **Coletar agora** on an enabled source. The server verifies the session and source ownership before using the server-only service role to collect that single feed. Manual collection is limited to five runs per user per ten minutes and does not require the GitHub cron secret. Automatic background collection still requires `KRYPTON_CRON_SECRET` in Vercel and matching `KRYPTON_INGEST_URL` / `KRYPTON_CRON_SECRET` GitHub Actions secrets.
