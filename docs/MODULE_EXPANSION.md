# Module expansion — 0.9.0 foundation

This cycle adds reusable application logic; it does not claim that external feeds are live.

## Portfolio intelligence
- Snapshot weights, concentration (Herfindahl-Hirschman index) and effective number of positions.
- Weighted portfolio return for a synchronized return period.
- Input values must already be expressed in a common base currency. Mixed currencies trigger a warning; this module does not perform FX conversion.
- Does not yet calculate tax lots, realized P&L, cash flows, benchmark attribution or time-weighted returns.

## Fixed-income scenarios
- Shared server/client-safe scenario calculator for CDI-linked and fixed-rate products.
- Estimates gross/net value, simplified IOF and regressive IR for common taxable products.
- Uses the 252-business-day convention and must be replaced by issuer-specific cash-flow terms when available.
- Exempt products, debentures with special tax rules, fees, credit risk, liquidity, FGC and contractual calendars are outside this first calculator.

## Learning engine
- SM-2-inspired recall scheduling with grade validation, ease-factor floor and due-date calculation.
- Persistence, learner diagnostics and adaptive question generation remain dependent on account storage and academy integration.

## Provider readiness
- `/api/market-data/status` exposes configured-vs-unconfigured provider slots without exposing secret values.
- Environment-variable presence is not evidence of provider health, data quality, licensing or redistribution permission.
- B3, issuer fixed-income, crypto and global feeds remain blocked until a suitable provider and license are verified.
- CVM status only indicates whether public Supabase environment variables exist; it does not verify migrations or ingestion.

## Release gate
Run `npm run typecheck`, `npm test`, `npm run lint`, and `npm run build` in CI. Apply database migrations and validate real data before enabling CVM results. No PR merge or production deployment is implied by this documentation.
