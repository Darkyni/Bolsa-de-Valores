-- Explicit least-privilege grants for the Krypton Investor schema.
-- Remove inherited/default grants first, then grant only each table's required operations.
revoke all on table
  public.investor_profiles,
  public.investor_portfolios,
  public.investor_assets,
  public.investor_transactions,
  public.investor_portfolio_snapshots,
  public.investor_goals,
  public.investor_income_events,
  public.investor_audit_log
from public, anon, authenticated;

grant select, insert, update on public.investor_profiles to authenticated;
grant select, insert, update on public.investor_portfolios to authenticated;
grant select, insert, update on public.investor_assets to authenticated;
grant select, insert on public.investor_transactions to authenticated;
grant select, insert on public.investor_portfolio_snapshots to authenticated;
grant select, insert, update, delete on public.investor_goals to authenticated;
grant select, insert, update, delete on public.investor_income_events to authenticated;
grant select on public.investor_audit_log to authenticated;

revoke all on sequence public.investor_audit_log_id_seq from public, anon, authenticated;
