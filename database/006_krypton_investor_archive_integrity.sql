-- Preserve the append-only ledger when portfolios are archived.
alter table public.investor_portfolios
  add column if not exists archived_at timestamptz;

drop policy if exists investor_portfolios_delete_own on public.investor_portfolios;
revoke delete on public.investor_portfolios from authenticated;

alter table public.investor_transactions
  drop constraint if exists investor_transactions_portfolio_owner_fk;
alter table public.investor_transactions
  add constraint investor_transactions_portfolio_owner_fk
  foreign key (portfolio_id, user_id)
  references public.investor_portfolios(id, user_id) on delete restrict;

alter table public.investor_portfolio_snapshots
  drop constraint if exists investor_portfolio_snapshots_portfolio_id_user_id_fkey;
alter table public.investor_portfolio_snapshots
  add constraint investor_snapshots_portfolio_owner_fk
  foreign key (portfolio_id, user_id)
  references public.investor_portfolios(id, user_id) on delete restrict;

alter table public.investor_income_events
  drop constraint if exists investor_income_events_portfolio_id_user_id_fkey;
alter table public.investor_income_events
  add constraint investor_income_portfolio_owner_fk
  foreign key (portfolio_id, user_id)
  references public.investor_portfolios(id, user_id) on delete restrict;

alter table public.investor_transactions
  drop constraint if exists investor_transactions_required_asset;
alter table public.investor_transactions
  add constraint investor_transactions_required_asset
  check (
    transaction_type not in (
      'buy','sell','dividend','jcp','fii_income','interest','amortization',
      'subscription','redemption','split','bonus'
    ) or asset_id is not null
  );
