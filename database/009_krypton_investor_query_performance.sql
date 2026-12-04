-- Performance hardening for Krypton Investor RLS and ownership foreign keys.
-- No row access semantics or existing data are changed.

do $$
declare
  policy_row record;
  new_qual text;
  new_check text;
  statement text;
begin
  for policy_row in
    select schemaname, tablename, policyname, qual, with_check
    from pg_policies
    where schemaname = 'public'
      and tablename like 'investor_%'
  loop
    new_qual := policy_row.qual;
    new_check := policy_row.with_check;

    if new_qual is not null
      and new_qual !~* 'select[[:space:]]+auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
    then
      new_qual := replace(new_qual, 'auth.uid()', '(select auth.uid())');
    end if;

    if new_check is not null
      and new_check !~* 'select[[:space:]]+auth[.]uid[[:space:]]*[(][[:space:]]*[)]'
    then
      new_check := replace(new_check, 'auth.uid()', '(select auth.uid())');
    end if;

    statement := format(
      'alter policy %I on %I.%I',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename
    );

    if new_qual is not null then
      statement := statement || format(' using (%s)', new_qual);
    end if;
    if new_check is not null then
      statement := statement || format(' with check (%s)', new_check);
    end if;

    execute statement;
  end loop;
end;
$$;

-- Cover the seven composite ownership foreign keys identified by the database linter.
create index if not exists investor_goals_portfolio_owner_idx
  on public.investor_goals (portfolio_id, user_id)
  where portfolio_id is not null;

create index if not exists investor_income_asset_owner_idx
  on public.investor_income_events (asset_id, user_id)
  where asset_id is not null;

create index if not exists investor_income_portfolio_owner_idx
  on public.investor_income_events (portfolio_id, user_id);

create index if not exists investor_snapshots_portfolio_owner_idx
  on public.investor_portfolio_snapshots (portfolio_id, user_id);

create index if not exists investor_transactions_asset_owner_idx
  on public.investor_transactions (asset_id, user_id)
  where asset_id is not null;

create index if not exists investor_transactions_portfolio_owner_idx
  on public.investor_transactions (portfolio_id, user_id);

create index if not exists investor_transactions_reversal_owner_idx
  on public.investor_transactions (reversal_of, user_id)
  where reversal_of is not null;
