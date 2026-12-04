-- Krypton Investor core: private wealth ledger.
-- Apply only to the existing Bolsa de Valores Supabase project.
-- All investor-owned records are scoped by auth.uid(); transaction rows are append-only.

create table if not exists public.investor_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  base_currency char(3) not null default 'BRL' check (base_currency ~ '^[A-Z]{3}$'),
  timezone text not null default 'America/Recife',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.investor_portfolios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 80),
  base_currency char(3) not null default 'BRL' check (base_currency ~ '^[A-Z]{3}$'),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id)
);
create unique index if not exists investor_portfolios_one_default_per_user on public.investor_portfolios(user_id) where is_default = true;
create index if not exists investor_portfolios_user_created_idx on public.investor_portfolios(user_id, created_at);

create table if not exists public.investor_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  asset_class text not null check (asset_class in ('equity','fii','etf','bdr','fixed_income','treasury','fund','crypto','cash','other')),
  symbol text not null check (length(trim(symbol)) between 1 and 32),
  name text not null check (length(trim(name)) between 1 and 160),
  issuer text,
  currency char(3) not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, asset_class, symbol)
);
create index if not exists investor_assets_user_class_idx on public.investor_assets(user_id, asset_class);

create table if not exists public.investor_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid not null,
  asset_id uuid,
  transaction_type text not null check (transaction_type in (
    'buy','sell','contribution','withdrawal','dividend','jcp','fii_income','interest',
    'amortization','fee','tax','transfer_in','transfer_out','subscription','redemption',
    'split','bonus','other'
  )),
  quantity numeric(28,10) not null default 0 check (quantity >= 0),
  unit_price numeric(28,10) check (unit_price is null or unit_price >= 0),
  gross_amount numeric(28,8) not null check (gross_amount >= 0),
  fees numeric(24,8) not null default 0 check (fees >= 0),
  taxes numeric(24,8) not null default 0 check (taxes >= 0),
  currency char(3) not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  fx_to_base numeric(20,10) not null default 1 check (fx_to_base > 0),
  happened_at timestamptz not null,
  notes text check (notes is null or length(notes) <= 2000),
  idempotency_key text,
  reversal_of uuid,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (portfolio_id, user_id) references public.investor_portfolios(id, user_id) on delete cascade,
  foreign key (asset_id, user_id) references public.investor_assets(id, user_id) on delete restrict,
  foreign key (reversal_of, user_id) references public.investor_transactions(id, user_id) on delete restrict,
  check (reversal_of is null or reversal_of <> id),
  check (transaction_type not in ('buy','sell','dividend','jcp','fii_income','interest','amortization','split','bonus') or asset_id is not null)
);
create unique index if not exists investor_transactions_idempotency_idx on public.investor_transactions(user_id, idempotency_key) where idempotency_key is not null;
create unique index if not exists investor_transactions_one_reversal_idx on public.investor_transactions(user_id, reversal_of) where reversal_of is not null;
create index if not exists investor_transactions_portfolio_date_idx on public.investor_transactions(portfolio_id, happened_at desc);
create index if not exists investor_transactions_asset_date_idx on public.investor_transactions(asset_id, happened_at desc) where asset_id is not null;

create table if not exists public.investor_portfolio_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid not null,
  reference_date date not null,
  invested_capital numeric(24,8) not null default 0 check (invested_capital >= 0),
  market_value numeric(24,8) not null default 0 check (market_value >= 0),
  cash_balance numeric(24,8) not null default 0,
  accrued_income numeric(24,8) not null default 0,
  currency char(3) not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  valuation_source text not null default 'manual' check (valuation_source in ('manual','market_feed','imported')),
  created_at timestamptz not null default now(),
  foreign key (portfolio_id, user_id) references public.investor_portfolios(id, user_id) on delete cascade,
  unique (portfolio_id, reference_date)
);
create index if not exists investor_snapshots_user_date_idx on public.investor_portfolio_snapshots(user_id, reference_date desc);

create table if not exists public.investor_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid,
  name text not null check (length(trim(name)) between 1 and 120),
  target_amount numeric(24,8) not null check (target_amount > 0),
  current_amount numeric(24,8) not null default 0 check (current_amount >= 0),
  currency char(3) not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  target_date date,
  status text not null default 'active' check (status in ('active','paused','completed','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (portfolio_id, user_id) references public.investor_portfolios(id, user_id) on delete set null
);
create index if not exists investor_goals_user_status_idx on public.investor_goals(user_id, status, target_date);

create table if not exists public.investor_income_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  portfolio_id uuid not null,
  asset_id uuid,
  income_type text not null check (income_type in ('dividend','jcp','fii_income','interest','amortization','other')),
  estimated_amount numeric(24,8) not null check (estimated_amount >= 0),
  actual_amount numeric(24,8) check (actual_amount is null or actual_amount >= 0),
  currency char(3) not null default 'BRL' check (currency ~ '^[A-Z]{3}$'),
  ex_date date,
  payment_date date,
  status text not null default 'expected' check (status in ('expected','confirmed','paid','cancelled')),
  notes text check (notes is null or length(notes) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (portfolio_id, user_id) references public.investor_portfolios(id, user_id) on delete cascade,
  foreign key (asset_id, user_id) references public.investor_assets(id, user_id) on delete restrict
);
create index if not exists investor_income_user_payment_idx on public.investor_income_events(user_id, payment_date, status);

create table if not exists public.investor_audit_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  action text not null check (action in ('insert','reverse')),
  after_data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists investor_audit_user_created_idx on public.investor_audit_log(user_id, created_at desc);

create or replace function public.investor_set_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger investor_profiles_updated_at before update on public.investor_profiles for each row execute function public.investor_set_updated_at();
create trigger investor_portfolios_updated_at before update on public.investor_portfolios for each row execute function public.investor_set_updated_at();
create trigger investor_assets_updated_at before update on public.investor_assets for each row execute function public.investor_set_updated_at();
create trigger investor_goals_updated_at before update on public.investor_goals for each row execute function public.investor_set_updated_at();
create trigger investor_income_updated_at before update on public.investor_income_events for each row execute function public.investor_set_updated_at();

create or replace function public.investor_log_transaction_insert()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  insert into public.investor_audit_log(user_id, entity_type, entity_id, action, after_data)
  values (new.user_id, 'transaction', new.id, case when new.reversal_of is null then 'insert' else 'reverse' end, to_jsonb(new));
  return new;
end;
$$;
create trigger investor_transaction_audit_insert after insert on public.investor_transactions for each row execute function public.investor_log_transaction_insert();

alter table public.investor_profiles enable row level security;
alter table public.investor_portfolios enable row level security;
alter table public.investor_assets enable row level security;
alter table public.investor_transactions enable row level security;
alter table public.investor_portfolio_snapshots enable row level security;
alter table public.investor_goals enable row level security;
alter table public.investor_income_events enable row level security;
alter table public.investor_audit_log enable row level security;

create policy "investor_profiles_select_own" on public.investor_profiles for select to authenticated using (auth.uid() = user_id);
create policy "investor_profiles_insert_own" on public.investor_profiles for insert to authenticated with check (auth.uid() = user_id);
create policy "investor_profiles_update_own" on public.investor_profiles for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "investor_portfolios_select_own" on public.investor_portfolios for select to authenticated using (auth.uid() = user_id);
create policy "investor_portfolios_insert_own" on public.investor_portfolios for insert to authenticated with check (auth.uid() = user_id);
create policy "investor_portfolios_update_own" on public.investor_portfolios for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "investor_portfolios_delete_own" on public.investor_portfolios for delete to authenticated using (auth.uid() = user_id);
create policy "investor_assets_select_own" on public.investor_assets for select to authenticated using (auth.uid() = user_id);
create policy "investor_assets_insert_own" on public.investor_assets for insert to authenticated with check (auth.uid() = user_id);
create policy "investor_assets_update_own" on public.investor_assets for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "investor_transactions_select_own" on public.investor_transactions for select to authenticated using (auth.uid() = user_id);
create policy "investor_transactions_insert_own" on public.investor_transactions for insert to authenticated with check (auth.uid() = user_id);
create policy "investor_snapshots_select_own" on public.investor_portfolio_snapshots for select to authenticated using (auth.uid() = user_id);
create policy "investor_snapshots_insert_own" on public.investor_portfolio_snapshots for insert to authenticated with check (auth.uid() = user_id);
create policy "investor_goals_select_own" on public.investor_goals for select to authenticated using (auth.uid() = user_id);
create policy "investor_goals_insert_own" on public.investor_goals for insert to authenticated with check (auth.uid() = user_id);
create policy "investor_goals_update_own" on public.investor_goals for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "investor_goals_delete_own" on public.investor_goals for delete to authenticated using (auth.uid() = user_id);
create policy "investor_income_select_own" on public.investor_income_events for select to authenticated using (auth.uid() = user_id);
create policy "investor_income_insert_own" on public.investor_income_events for insert to authenticated with check (auth.uid() = user_id);
create policy "investor_income_update_own" on public.investor_income_events for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "investor_income_delete_own" on public.investor_income_events for delete to authenticated using (auth.uid() = user_id);
create policy "investor_audit_select_own" on public.investor_audit_log for select to authenticated using (auth.uid() = user_id);

grant select, insert, update on public.investor_profiles to authenticated;
grant select, insert, update, delete on public.investor_portfolios to authenticated;
grant select, insert, update on public.investor_assets to authenticated;
grant select, insert on public.investor_transactions to authenticated;
grant select, insert on public.investor_portfolio_snapshots to authenticated;
grant select, insert, update, delete on public.investor_goals to authenticated;
grant select, insert, update, delete on public.investor_income_events to authenticated;
grant select on public.investor_audit_log to authenticated;
grant usage, select on sequence public.investor_audit_log_id_seq to authenticated;
