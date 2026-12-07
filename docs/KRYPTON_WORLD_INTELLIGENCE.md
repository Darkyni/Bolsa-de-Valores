# Krypton World Intelligence — operational setup

## What is implemented

- RSS/Atom source registry scoped to the authenticated user's Krypton workspace.
- Initial allowlist: Agência Brasil, BBC, Deutsche Welle, The Guardian and NPR feed hosts.
- Scheduled ingestion endpoint at `POST /api/intelligence/news/ingest`.
- Feed metadata extraction, basic topic classification, URL deduplication and source/run audit.
- New publications are copied into the existing Krypton memory as unverified `source_note` records with source references.
- PostgreSQL full-text retrieval endpoint at `GET /api/intelligence/news/search`.
- News dashboard at `/intelligence/news`.
- No paid AI provider is required for ingestion and indexing metadata.
- Authenticated research workbench with PostgreSQL full-text RAG, source manifest, and research-run audit.
- Optional OpenAI-compatible model adapter; it stays disabled until a server-side endpoint and model are configured.
- Specialist agent registry for the eight planned roles; only the research entrypoint is currently enabled.

The collector stores RSS/Atom metadata and feed descriptions only. It does not bypass paywalls or scrape full articles. When a model provider is configured, a separate bounded analyzer can summarize feed descriptions and extract claim types and entities; this does not verify factual truth or train model weights. All imported publications start as `unverified`.

## Required server environment

Configure these variables in Vercel (Production/Preview as appropriate):

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only; never prefix with NEXT_PUBLIC.
- `KRYPTON_CRON_SECRET` — long random secret used to authenticate scheduled ingestion.

## GitHub Actions scheduling

Add repository Actions secrets:

- `KRYPTON_INGEST_URL` = full URL ending in `/api/intelligence/news/ingest`
- `KRYPTON_CRON_SECRET` = exactly the same value configured in Vercel.

The workflow `.github/workflows/krypton-world-news.yml` requests a run every five minutes. GitHub-hosted scheduled workflows can be delayed and are not a real-time guarantee. Check repository Actions settings and workflow status.

## Initial supported feeds

- Agência Brasil — Economia: `https://agenciabrasil.ebc.com.br/rss/economia/feed.xml`
- Agência Brasil — Últimas notícias: `https://agenciabrasil.ebc.com.br/rss/ultimasnoticias/feed.xml`\n- BBC World: `https://feeds.bbci.co.uk/news/world/rss.xml`
- Deutsche Welle: `https://rss.dw.com/rdf/rss-en-all`
- The Guardian World: `https://www.theguardian.com/world/rss`
- NPR News: `https://feeds.npr.org/1001/rss.xml`

Only approved HTTPS hostnames can be registered to reduce server-side request forgery risk. Extend the allowlist through code review after checking a publisher's terms and feed behavior.

## Cost and capability boundaries

The feed collector, Postgres persistence, full-text indexing, GitHub Actions scheduling and the dashboard can operate without a paid LLM API. Free hosting and database quotas still apply. The ingestion interval is a best-effort five-minute schedule, not minute-by-minute guaranteed processing.

LLM-based summarization, entity resolution, cross-source corroboration and semantic embeddings are not enabled by this first news-ingestion slice. They require a separately configured model provider or a self-hosted model runtime. Ollama is suitable for local experimentation but cannot be assumed to run continuously on Vercel's serverless runtime. Do not claim autonomous learning or global news coverage.


## Scheduling and throughput

The scheduled worker is intentionally limited to one source per invocation and a short serverless timeout so it can fit the Vercel Hobby runtime envelope. It rotates through the oldest-collected source first. The GitHub Actions schedule is best-effort, may be delayed, and scheduled workflows run from the repository's default branch; therefore the workflow will only run automatically after this PR is merged into that branch. A manual `workflow_dispatch` run can be used on a selected branch after secrets are configured.

The collector archives RSS/Atom entries as source notes, not as verified facts. It currently does not perform LLM summarization, claim extraction, cross-source verification, semantic embeddings, or model-weight training.


## Optional language model provider

Set server-only Vercel environment variables:

- `KRYPTON_LLM_ENABLED=true` — explicit opt-in to model generation; without this flag, no model calls occur.\n- `KRYPTON_LLM_ENABLED=true` — explicit opt-in switch; generation stays off by default.
- `KRYPTON_LLM_BASE_URL` — trusted HTTPS base URL ending in `/v1` for an OpenAI-compatible service.
- `KRYPTON_LLM_MODEL` — exact model identifier supported by that service.
- `KRYPTON_LLM_API_KEY` — optional for local Ollama; required by most hosted endpoints.

The application calls `/chat/completions`, with a short timeout and capped output tokens. Secrets are never returned by the provider-status endpoint. Use a provider with a verified free quota or run Ollama on hardware you control; Ollama on a developer's localhost is not reachable from Vercel. The app does not select a provider or spend credits automatically.

## Research behavior

`POST /api/intelligence/research` is authenticated, scoped to the user's workspace, and limited to five runs per ten minutes. It retrieves matching memory notes and news articles using PostgreSQL full-text search, then optionally synthesizes the retrieved evidence with the configured model. The model receives external content as untrusted data and is instructed to ignore embedded instructions. Findings cite evidence IDs and preserve source manifests. If no model is configured or no evidence is found, the run is recorded as partial rather than inventing an answer.

The eight specialist roles are registered as a permission-scoped roadmap; only the Research Agent currently has an enabled execution path. No agent can call arbitrary tools, run code, change permissions, or deploy software.


## Optional news analysis

The scheduled workflow also calls `POST /api/intelligence/news/analyze` after ingestion. It processes one pending article per invocation, only when a model provider is configured. The scheduler checks every five minutes on a best-effort GitHub Actions schedule. Each invocation collects at most one source that is due according to its configured interval and analyzes at most one article. The output contains a summary, detected language, named entities, and extracted claim types (factual claim, opinion, or forecast). It does not mark claims as true; all articles remain `unverified` until corroboration workflows are implemented. If no provider is configured, the endpoint reports `waiting_for_model` and ingestion/indexing continue normally.


Each source has a configurable polling interval from 5 minutes to 24 hours. The scheduler checks the due time and skips sources that have not reached their configured interval. Only one due source is collected per scheduled invocation to remain within serverless free-tier execution limits.


Generation is deliberately capped: five research runs per ten minutes and twenty per workspace per 24 hours; the news analyzer processes at most one article per scheduler run and caps successful analyses at 48 per rolling 24 hours. Output tokens are capped per request. These safeguards reduce quota exhaustion and accidental spending; provider-side free-tier limits still apply.


## Database access hardening

Migrations 018, 020 and 021 link archived items to their memory notes, store source polling intervals, and restrict the news tables to their intended roles. RLS remains enabled and owner-scoped. Anonymous access is revoked; authenticated users can manage their own source registry but can only read archived articles and ingestion runs. The service role is used only by server-side workers.
