-- Krypton World Intelligence: source registry, article archive and ingestion audit.
-- Applied to the existing Bolsa de Valores Supabase project.

create table if not exists public.krypton_ai_news_sources (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 160),
  feed_url text not null check (length(feed_url) <= 2048),
  category text not null default 'general',
  language text not null default 'und',
  enabled boolean not null default true,
  last_fetched_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id, owner_user_id),
  unique (workspace_id, feed_url),
  constraint krypton_ai_news_sources_workspace_owner_fk
    foreign key (workspace_id, owner_user_id)
    references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade
);
create index if not exists krypton_ai_news_sources_due_idx
  on public.krypton_ai_news_sources(enabled, last_fetched_at);

create table if not exists public.krypton_ai_news_articles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  source_id uuid,
  title text not null check (length(trim(title)) between 1 and 1000),
  url text not null check (length(url) <= 2048),
  publisher text,
  author text,
  description text,
  content_excerpt text,
  language text not null default 'und',
  categories text[] not null default '{}',
  entities jsonb not null default '[]'::jsonb check (jsonb_typeof(entities) = 'array'),
  published_at timestamptz,
  fetched_at timestamptz not null default now(),
  content_hash text not null,
  relevance_score numeric(5,4) check (relevance_score between 0 and 1),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','corroborated','disputed','retracted')),
  processing_status text not null default 'pending'
    check (processing_status in ('pending','indexed','failed')),
  created_at timestamptz not null default now(),
  unique (workspace_id, url),
  constraint krypton_ai_news_articles_workspace_owner_fk
    foreign key (workspace_id, owner_user_id)
    references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade,
  constraint krypton_ai_news_articles_source_fk
    foreign key (source_id, workspace_id, owner_user_id)
    references public.krypton_ai_news_sources(id, workspace_id, owner_user_id)
    on delete set null (source_id)
);
create index if not exists krypton_ai_news_articles_published_idx
  on public.krypton_ai_news_articles(workspace_id, published_at desc nulls last);
create index if not exists krypton_ai_news_articles_search_idx
  on public.krypton_ai_news_articles using gin (
    to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(content_excerpt,''))
  );

create table if not exists public.krypton_ai_news_ingest_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  source_id uuid,
  status text not null check (status in ('running','succeeded','partial','failed')),
  fetched_count integer not null default 0 check (fetched_count >= 0),
  inserted_count integer not null default 0 check (inserted_count >= 0),
  error_count integer not null default 0 check (error_count >= 0),
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  constraint krypton_ai_news_ingest_runs_workspace_owner_fk
    foreign key (workspace_id, owner_user_id)
    references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade,
  constraint krypton_ai_news_ingest_runs_source_fk
    foreign key (source_id, workspace_id, owner_user_id)
    references public.krypton_ai_news_sources(id, workspace_id, owner_user_id)
    on delete set null (source_id)
);
create index if not exists krypton_ai_news_ingest_runs_workspace_idx
  on public.krypton_ai_news_ingest_runs(workspace_id, started_at desc);

alter table public.krypton_ai_news_sources enable row level security;
alter table public.krypton_ai_news_articles enable row level security;
alter table public.krypton_ai_news_ingest_runs enable row level security;

drop policy if exists krypton_ai_news_sources_owner_select on public.krypton_ai_news_sources;
create policy krypton_ai_news_sources_owner_select on public.krypton_ai_news_sources
  for select to authenticated using (owner_user_id = (select auth.uid()));
drop policy if exists krypton_ai_news_sources_owner_insert on public.krypton_ai_news_sources;
create policy krypton_ai_news_sources_owner_insert on public.krypton_ai_news_sources
  for insert to authenticated with check (
    owner_user_id = (select auth.uid()) and exists (
      select 1 from public.krypton_ai_workspaces w
      where w.id = workspace_id and w.owner_user_id = (select auth.uid())
    )
  );
drop policy if exists krypton_ai_news_sources_owner_update on public.krypton_ai_news_sources;
create policy krypton_ai_news_sources_owner_update on public.krypton_ai_news_sources
  for update to authenticated using (owner_user_id = (select auth.uid()))
  with check (owner_user_id = (select auth.uid()));
drop policy if exists krypton_ai_news_sources_owner_delete on public.krypton_ai_news_sources;
create policy krypton_ai_news_sources_owner_delete on public.krypton_ai_news_sources
  for delete to authenticated using (owner_user_id = (select auth.uid()));

drop policy if exists krypton_ai_news_articles_owner_select on public.krypton_ai_news_articles;
create policy krypton_ai_news_articles_owner_select on public.krypton_ai_news_articles
  for select to authenticated using (owner_user_id = (select auth.uid()));
drop policy if exists krypton_ai_news_ingest_runs_owner_select on public.krypton_ai_news_ingest_runs;
create policy krypton_ai_news_ingest_runs_owner_select on public.krypton_ai_news_ingest_runs
  for select to authenticated using (owner_user_id = (select auth.uid()));

grant select, insert, update, delete on public.krypton_ai_news_sources to authenticated;
grant select on public.krypton_ai_news_articles to authenticated;
grant select on public.krypton_ai_news_ingest_runs to authenticated;
grant all on public.krypton_ai_news_sources, public.krypton_ai_news_articles, public.krypton_ai_news_ingest_runs to service_role;
