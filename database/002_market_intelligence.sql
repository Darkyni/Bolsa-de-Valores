-- Market intelligence foundation: provenance, CVM fund observations and ingestion audit.
-- Apply only after reviewing the target Supabase project and enabling RLS.

create table if not exists public.data_sources (
  id text primary key,
  name text not null,
  publisher text not null,
  source_url text not null,
  license_name text,
  attribution text,
  refresh_expectation text,
  enabled boolean not null default false,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.ingestion_runs (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.data_sources(id),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  status text not null check (status in ('running','succeeded','partial','failed')),
  records_read bigint not null default 0,
  records_inserted bigint not null default 0,
  records_rejected bigint not null default 0,
  source_reference text,
  error_summary text,
  metadata jsonb not null default '{}'::jsonb
);

create table if not exists public.cvm_fund_classes (
  cnpj_classe text primary key,
  cnpj_fundo text,
  id_registro_fundo text,
  id_registro_classe text,
  codigo_cvm text,
  denomination text not null,
  fund_type text,
  class_type text,
  classification text,
  situation text,
  administrator text,
  manager text,
  source_updated_at timestamptz,
  ingested_at timestamptz not null default now(),
  raw_record jsonb not null default '{}'::jsonb
);

create index if not exists cvm_fund_classes_name_idx on public.cvm_fund_classes using gin (to_tsvector('simple', denomination));
create index if not exists cvm_fund_classes_cnpj_fund_idx on public.cvm_fund_classes(cnpj_fundo);

create table if not exists public.cvm_fund_daily (
  cnpj_fundo_classe text not null,
  id_subclasse text not null default '',
  competence_date date not null,
  total_portfolio_value numeric(24,6),
  net_asset_value numeric(24,6),
  quota_value numeric(24,12),
  subscriptions numeric(24,6),
  redemptions numeric(24,6),
  investor_count bigint,
  source_id text not null default 'cvm_fi_daily',
  ingestion_run_id uuid references public.ingestion_runs(id),
  source_file text not null,
  ingested_at timestamptz not null default now(),
  primary key (cnpj_fundo_classe, id_subclasse, competence_date),
  check (total_portfolio_value is null or total_portfolio_value >= 0),
  check (net_asset_value is null or net_asset_value >= 0),
  check (quota_value is null or quota_value >= 0),
  check (investor_count is null or investor_count >= 0)
);

create index if not exists cvm_fund_daily_date_idx on public.cvm_fund_daily(competence_date desc);
create index if not exists cvm_fund_daily_cnpj_date_idx on public.cvm_fund_daily(cnpj_fundo_classe, competence_date desc);

create table if not exists public.market_observations (
  id bigserial primary key,
  instrument_id text not null,
  instrument_type text not null,
  observed_at timestamptz not null,
  reference_date date,
  value numeric(28,10) not null,
  currency text,
  unit text,
  observation_status text not null check (observation_status in ('realtime','delayed','close','indicative','historical')),
  source_id text not null references public.data_sources(id),
  source_record_id text,
  ingested_at timestamptz not null default now(),
  unique (instrument_id, observed_at, source_id)
);

create index if not exists market_observations_instrument_time_idx on public.market_observations(instrument_id, observed_at desc);

insert into public.data_sources (id, name, publisher, source_url, license_name, attribution, refresh_expectation, enabled)
values
  ('bcb_sgs', 'Sistema Gerenciador de Séries Temporais', 'Banco Central do Brasil', 'https://api.bcb.gov.br/dados/serie/bcdata.sgs', 'Consultar termos vigentes', 'Fonte: Banco Central do Brasil — SGS', 'Conforme periodicidade de cada série', true),
  ('cvm_fi_daily', 'Informe Diário de Fundos', 'Comissão de Valores Mobiliários', 'https://dados.cvm.gov.br/dataset/fi-doc-inf_diario', 'ODbL — Open Data Commons', 'Fonte: CVM — Dados Abertos', 'Atualização diária sujeita a atrasos do portal', false)
on conflict (id) do update set name = excluded.name, publisher = excluded.publisher, source_url = excluded.source_url,
  license_name = excluded.license_name, attribution = excluded.attribution, refresh_expectation = excluded.refresh_expectation;

-- Ingestion tables are service-role only until an authenticated application flow exists.
alter table public.data_sources enable row level security;
alter table public.ingestion_runs enable row level security;
alter table public.cvm_fund_classes enable row level security;
alter table public.cvm_fund_daily enable row level security;
alter table public.market_observations enable row level security;

revoke all on public.data_sources, public.ingestion_runs, public.cvm_fund_classes, public.cvm_fund_daily, public.market_observations from anon, authenticated;
grant select on public.data_sources, public.cvm_fund_classes, public.cvm_fund_daily, public.market_observations to authenticated;
-- Add explicit public read policies only after the application has a reviewed publication policy.
