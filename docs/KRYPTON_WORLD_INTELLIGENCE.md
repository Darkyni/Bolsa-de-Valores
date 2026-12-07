# Krypton World Intelligence — operational setup

## What is implemented

- RSS/Atom source registry scoped to the authenticated user's Krypton workspace.
- Initial allowlist: BBC, Deutsche Welle, The Guardian and NPR feed hosts.
- Scheduled ingestion endpoint at `POST /api/intelligence/news/ingest`.
- Feed metadata extraction, basic topic classification, URL deduplication and source/run audit.
- News dashboard at `/intelligence/news`.
- No paid AI provider is required for ingestion and indexing metadata.

The collector stores RSS/Atom metadata and feed descriptions only. It does not bypass paywalls, scrape full articles, verify factual truth, summarize with an LLM, or train model weights. All imported publications start as `unverified`.

## Required server environment

Configure these variables in Vercel (Production/Preview as appropriate):

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only; never prefix with NEXT_PUBLIC.
- `KRYPTON_CRON_SECRET` — long random secret used to authenticate scheduled ingestion.

## GitHub Actions scheduling

Add repository Actions secrets:

- `KRYPTON_INGEST_URL` = full URL ending in `/api/intelligence/news/ingest`
- `KRYPTON_CRON_SECRET` = exactly the same value configured in Vercel.

The workflow `.github/workflows/krypton-world-news.yml` requests a run every 15 minutes. GitHub-hosted scheduled workflows can be delayed and are not a real-time guarantee. Check repository Actions settings and workflow status.

## Initial supported feeds

- BBC World: `https://feeds.bbci.co.uk/news/world/rss.xml`
- Deutsche Welle: `https://rss.dw.com/rdf/rss-en-all`
- The Guardian World: `https://www.theguardian.com/world/rss`
- NPR News: `https://feeds.npr.org/1001/rss.xml`

Only approved HTTPS hostnames can be registered to reduce server-side request forgery risk. Extend the allowlist through code review after checking a publisher's terms and feed behavior.

## Cost and capability boundaries

The feed collector, Postgres persistence, full-text indexing, GitHub Actions scheduling and the dashboard can operate without a paid LLM API. Free hosting and database quotas still apply. The ingestion interval is a best-effort 15-minute schedule, not minute-by-minute guaranteed processing.

LLM-based summarization, entity resolution, cross-source corroboration and semantic embeddings are not enabled by this first news-ingestion slice. They require a separately configured model provider or a self-hosted model runtime. Ollama is suitable for local experimentation but cannot be assumed to run continuously on Vercel's serverless runtime. Do not claim autonomous learning or global news coverage.
