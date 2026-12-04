-- Freeze portfolio-owned writes after a portfolio is archived.
-- Existing rows remain readable; the append-only ledger is never deleted or rewritten.

drop policy if exists investor_transactions_insert_own on public.investor_transactions;
create policy investor_transactions_insert_own
on public.investor_transactions
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.investor_portfolios p
    where p.id = portfolio_id
      and p.user_id = (select auth.uid())
      and p.archived_at is null
  )
);

drop policy if exists investor_snapshots_insert_own on public.investor_portfolio_snapshots;
create policy investor_snapshots_insert_own
on public.investor_portfolio_snapshots
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.investor_portfolios p
    where p.id = portfolio_id
      and p.user_id = (select auth.uid())
      and p.archived_at is null
  )
);

drop policy if exists investor_goals_insert_own on public.investor_goals;
create policy investor_goals_insert_own
on public.investor_goals
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and (
    portfolio_id is null
    or exists (
      select 1
      from public.investor_portfolios p
      where p.id = portfolio_id
        and p.user_id = (select auth.uid())
        and p.archived_at is null
    )
  )
);

drop policy if exists investor_goals_update_own on public.investor_goals;
create policy investor_goals_update_own
on public.investor_goals
for update to authenticated
using (
  (select auth.uid()) = user_id
  and (
    portfolio_id is null
    or exists (
      select 1
      from public.investor_portfolios p
      where p.id = portfolio_id
        and p.user_id = (select auth.uid())
        and p.archived_at is null
    )
  )
)
with check (
  (select auth.uid()) = user_id
  and (
    portfolio_id is null
    or exists (
      select 1
      from public.investor_portfolios p
      where p.id = portfolio_id
        and p.user_id = (select auth.uid())
        and p.archived_at is null
    )
  )
);

drop policy if exists investor_goals_delete_own on public.investor_goals;
create policy investor_goals_delete_own
on public.investor_goals
for delete to authenticated
using (
  (select auth.uid()) = user_id
  and (
    portfolio_id is null
    or exists (
      select 1
      from public.investor_portfolios p
      where p.id = portfolio_id
        and p.user_id = (select auth.uid())
        and p.archived_at is null
    )
  )
);

drop policy if exists investor_income_insert_own on public.investor_income_events;
create policy investor_income_insert_own
on public.investor_income_events
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.investor_portfolios p
    where p.id = portfolio_id
      and p.user_id = (select auth.uid())
      and p.archived_at is null
  )
);

drop policy if exists investor_income_update_own on public.investor_income_events;
create policy investor_income_update_own
on public.investor_income_events
for update to authenticated
using (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.investor_portfolios p
    where p.id = portfolio_id
      and p.user_id = (select auth.uid())
      and p.archived_at is null
  )
)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.investor_portfolios p
    where p.id = portfolio_id
      and p.user_id = (select auth.uid())
      and p.archived_at is null
  )
);

drop policy if exists investor_income_delete_own on public.investor_income_events;
create policy investor_income_delete_own
on public.investor_income_events
for delete to authenticated
using (
  (select auth.uid()) = user_id
  and exists (
    select 1
    from public.investor_portfolios p
    where p.id = portfolio_id
      and p.user_id = (select auth.uid())
      and p.archived_at is null
  )
);
