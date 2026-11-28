-- Initial schema. Apply only after configuring a dedicated Supabase project.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_currency char(3) not null default 'BRL',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.watchlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.watchlist_items (
  id uuid primary key default gen_random_uuid(),
  watchlist_id uuid not null references public.watchlists(id) on delete cascade,
  symbol text not null,
  asset_class text not null,
  created_at timestamptz not null default now(),
  unique (watchlist_id, symbol, asset_class)
);

create table if not exists public.virtual_portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  created_at timestamptz not null default now()
);

create table if not exists public.virtual_transactions (
  id uuid primary key default gen_random_uuid(),
  portfolio_id uuid not null references public.virtual_portfolios(id) on delete cascade,
  symbol text not null,
  asset_class text not null,
  side text not null check (side in ('buy', 'sell')),
  quantity numeric(24,10) not null check (quantity > 0),
  unit_price numeric(24,10) not null check (unit_price >= 0),
  currency char(3) not null default 'BRL',
  transacted_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.watchlists enable row level security;
alter table public.watchlist_items enable row level security;
alter table public.virtual_portfolios enable row level security;
alter table public.virtual_transactions enable row level security;

create policy "profiles_select_own" on public.profiles for select using (auth.uid() = id);
create policy "profiles_update_own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);
create policy "watchlists_own" on public.watchlists for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "watchlist_items_own" on public.watchlist_items for all using (
  exists (select 1 from public.watchlists w where w.id = watchlist_id and w.user_id = auth.uid())
) with check (
  exists (select 1 from public.watchlists w where w.id = watchlist_id and w.user_id = auth.uid())
);
create policy "virtual_portfolios_own" on public.virtual_portfolios for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "virtual_transactions_own" on public.virtual_transactions for all using (
  exists (select 1 from public.virtual_portfolios p where p.id = portfolio_id and p.user_id = auth.uid())
) with check (
  exists (select 1 from public.virtual_portfolios p where p.id = portfolio_id and p.user_id = auth.uid())
);
