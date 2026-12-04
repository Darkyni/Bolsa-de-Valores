-- Correct the optional portfolio relationship without nulling the owner ID.
alter table public.investor_goals
  drop constraint if exists investor_goals_portfolio_id_user_id_fkey;
alter table public.investor_goals
  add constraint investor_goals_portfolio_owner_fk
  foreign key (portfolio_id, user_id)
  references public.investor_portfolios(id, user_id)
  on delete set null (portfolio_id);

-- The ledger trigger writes the audit row under a fixed search_path.
-- The function is not callable by API roles; only the table trigger invokes it.
create or replace function public.investor_log_transaction_insert()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.investor_audit_log(user_id, entity_type, entity_id, action, after_data)
  values (new.user_id, 'transaction', new.id,
    case when new.reversal_of is null then 'insert' else 'reverse' end,
    to_jsonb(new));
  return new;
end;
$$;
revoke all on function public.investor_log_transaction_insert() from public, anon, authenticated;
