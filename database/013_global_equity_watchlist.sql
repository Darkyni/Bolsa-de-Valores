create table if not exists public.global_equity_watchlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  symbol text not null check (symbol ~ '^[A-Z0-9.^=-]{1,12}$'),
  company_name text not null check (length(trim(company_name)) between 1 and 160),
  exchange text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, symbol)
);

create index if not exists global_equity_watchlist_user_created_idx
  on public.global_equity_watchlist(user_id, created_at desc);

alter table public.global_equity_watchlist enable row level security;

create policy "global_equity_watchlist_select_own"
  on public.global_equity_watchlist for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "global_equity_watchlist_insert_own"
  on public.global_equity_watchlist for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "global_equity_watchlist_delete_own"
  on public.global_equity_watchlist for delete to authenticated
  using ((select auth.uid()) = user_id);

grant select, insert, delete on public.global_equity_watchlist to authenticated;
revoke all on public.global_equity_watchlist from anon;
