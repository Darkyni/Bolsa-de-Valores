-- Allow users to inspect only their own restore receipts; keep the import ledger immutable.
create index if not exists investor_backup_imports_portfolio_owner_idx
  on public.investor_backup_imports (portfolio_id, user_id);

create policy investor_backup_imports_select_own
on public.investor_backup_imports
for select to authenticated
using ((select auth.uid()) = user_id);

grant select on public.investor_backup_imports to authenticated;
