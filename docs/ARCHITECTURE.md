# Architecture — Finance Intelligence Platform

## Principles
- No synthetic market quotes, chart points, rankings, headlines or financial recommendations.
- Every market observation must carry source, observation timestamp and data status.
- Provider integrations are isolated behind adapters and can be replaced independently.
- Public market data is separated from private user data.
- Browser bundles never receive provider secrets or Supabase service-role credentials.

## Initial application
- Next.js App Router + React + TypeScript.
- Server-side integration boundary under `lib/market-data`.
- PostgreSQL/Supabase schema for profiles, watchlists and virtual portfolios.
- Responsive interface with explicit unavailable states until trusted data sources are configured.

## Data contract
A quote must include symbol, instrument name, currency, numeric price, absolute and percentage change, ISO timestamp with timezone, status (`realtime`, `delayed`, `close`, `indicative`, `historical`, `unavailable`) and source identifier.

## Next architecture decisions
1. Select data vendors by asset class, coverage, latency, licensing and total cost.
2. Add ingestion jobs, normalized instrument master and append-only observations.
3. Add freshness SLAs per market and session calendar.
4. Add server-side caching and provider health telemetry.
5. Add authentication middleware and account lifecycle flows.

## Official macroeconomic data adapter

The first connected public-data source is the Banco Central do Brasil SGS API. The adapter currently requests a bounded recent date window for CDI annualized (series 4389), Selic target (432), monthly IPCA (433), and the daily USD selling exchange rate (1). It validates the response shape, numeric values and observation dates, rejects future-dated observations, preserves the reference date, and classifies freshness. The API endpoint tolerates partial upstream failures and never fills gaps with synthetic values. The application caches upstream responses and labels the source and reference date.

The SGS series are macroeconomic/statistical references, not a licensed real-time exchange feed. Attribution and applicable open-data license obligations must be reviewed before broad redistribution or commercial reuse.
