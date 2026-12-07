-- Krypton Adaptive Intelligence — persistent foundation.
-- Apply only to the existing Krypton/Bolsa de Valores Supabase project.
-- This migration creates private research, memory, experiment and evaluation records.
-- It does NOT enable model training, autonomous code execution or automatic deployment.

create table if not exists public.krypton_ai_workspaces (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  purpose text not null default 'general_intelligence' check (purpose in ('general_intelligence')),
  status text not null default 'active' check (status in ('active','paused','archived')),
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_user_id)
);
create index if not exists krypton_ai_workspaces_owner_idx on public.krypton_ai_workspaces(owner_user_id, created_at desc);

create table if not exists public.krypton_ai_memory_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  memory_type text not null check (memory_type in ('fact','concept','procedure','decision','experience','source_note')),
  title text not null check (length(trim(title)) between 1 and 240),
  content text not null check (length(trim(content)) between 1 and 50000),
  source_refs jsonb not null default '[]'::jsonb check (jsonb_typeof(source_refs) = 'array'),
  tags text[] not null default '{}',
  confidence numeric(5,4) check (confidence is null or confidence between 0 and 1),
  verification_status text not null default 'unverified' check (verification_status in ('unverified','supported','contested','superseded')),
  observed_at timestamptz,
  expires_at timestamptz,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  search_document tsvector generated always as (to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(content, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, owner_user_id) references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade,
  unique (id, workspace_id, owner_user_id)
);
create index if not exists krypton_ai_memory_owner_created_idx on public.krypton_ai_memory_items(owner_user_id, created_at desc);
create index if not exists krypton_ai_memory_search_idx on public.krypton_ai_memory_items using gin(search_document);
create index if not exists krypton_ai_memory_tags_idx on public.krypton_ai_memory_items using gin(tags);

create table if not exists public.krypton_ai_research_runs (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  objective text not null check (length(trim(objective)) between 1 and 4000),
  status text not null default 'queued' check (status in ('queued','running','succeeded','partial','failed','cancelled')),
  query_plan jsonb not null default '{}'::jsonb check (jsonb_typeof(query_plan) = 'object'),
  source_manifest jsonb not null default '[]'::jsonb check (jsonb_typeof(source_manifest) = 'array'),
  findings jsonb not null default '[]'::jsonb check (jsonb_typeof(findings) = 'array'),
  limitations text[] not null default '{}',
  started_at timestamptz,
  completed_at timestamptz,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, owner_user_id) references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade,
  unique (id, workspace_id, owner_user_id),
  check (completed_at is null or started_at is null or completed_at >= started_at)
);
create index if not exists krypton_ai_research_owner_created_idx on public.krypton_ai_research_runs(owner_user_id, created_at desc);
create index if not exists krypton_ai_research_workspace_status_idx on public.krypton_ai_research_runs(workspace_id, status, created_at desc);

create table if not exists public.krypton_ai_hypotheses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  research_run_id uuid,
  statement text not null check (length(trim(statement)) between 1 and 4000),
  rationale text not null default '',
  testable_prediction jsonb not null default '{}'::jsonb check (jsonb_typeof(testable_prediction) = 'object'),
  assumptions text[] not null default '{}',
  status text not null default 'proposed' check (status in ('proposed','testing','supported','rejected','inconclusive','superseded')),
  confidence_before numeric(5,4) check (confidence_before is null or confidence_before between 0 and 1),
  confidence_after numeric(5,4) check (confidence_after is null or confidence_after between 0 and 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, owner_user_id) references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade,
  foreign key (research_run_id, workspace_id, owner_user_id) references public.krypton_ai_research_runs(id, workspace_id, owner_user_id) on delete set null,
  unique (id, workspace_id, owner_user_id)
);
create index if not exists krypton_ai_hypotheses_workspace_status_idx on public.krypton_ai_hypotheses(workspace_id, status, created_at desc);

create table if not exists public.krypton_ai_experiments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  hypothesis_id uuid,
  name text not null check (length(trim(name)) between 1 and 180),
  experiment_type text not null check (experiment_type in ('benchmark','backtest','simulation','ab_test','retrieval_eval','model_eval','other')),
  protocol jsonb not null default '{}'::jsonb check (jsonb_typeof(protocol) = 'object'),
  dataset_manifest jsonb not null default '[]'::jsonb check (jsonb_typeof(dataset_manifest) = 'array'),
  status text not null default 'planned' check (status in ('planned','running','completed','failed','cancelled')),
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, owner_user_id) references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade,
  foreign key (hypothesis_id, workspace_id, owner_user_id) references public.krypton_ai_hypotheses(id, workspace_id, owner_user_id) on delete set null,
  unique (id, workspace_id, owner_user_id),
  check (completed_at is null or started_at is null or completed_at >= started_at)
);
create index if not exists krypton_ai_experiments_workspace_status_idx on public.krypton_ai_experiments(workspace_id, status, created_at desc);

create table if not exists public.krypton_ai_evaluations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  experiment_id uuid,
  research_run_id uuid,
  evaluator_version text not null check (length(trim(evaluator_version)) between 1 and 80),
  metric_name text not null check (length(trim(metric_name)) between 1 and 120),
  metric_value numeric,
  baseline_value numeric,
  sample_size integer check (sample_size is null or sample_size >= 0),
  passed boolean,
  findings jsonb not null default '{}'::jsonb check (jsonb_typeof(findings) = 'object'),
  limitations text[] not null default '{}',
  evaluated_at timestamptz not null default now(),
  foreign key (workspace_id, owner_user_id) references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade,
  foreign key (experiment_id, workspace_id, owner_user_id) references public.krypton_ai_experiments(id, workspace_id, owner_user_id) on delete set null,
  foreign key (research_run_id, workspace_id, owner_user_id) references public.krypton_ai_research_runs(id, workspace_id, owner_user_id) on delete set null
);
create index if not exists krypton_ai_evaluations_workspace_date_idx on public.krypton_ai_evaluations(workspace_id, evaluated_at desc);
create index if not exists krypton_ai_evaluations_experiment_idx on public.krypton_ai_evaluations(experiment_id, evaluated_at desc) where experiment_id is not null;

create table if not exists public.krypton_ai_improvement_proposals (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  experiment_id uuid,
  title text not null check (length(trim(title)) between 1 and 180),
  rationale text not null check (length(trim(rationale)) between 1 and 6000),
  change_scope text not null check (change_scope in ('prompt','retrieval','tool_config','evaluation','model_config','code_change')),
  proposed_change jsonb not null default '{}'::jsonb check (jsonb_typeof(proposed_change) = 'object'),
  expected_benefit text not null default '',
  risk_assessment text not null default '',
  status text not null default 'pending_review' check (status in ('pending_review','approved','rejected','implemented','rolled_back')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  implementation_ref text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (workspace_id, owner_user_id) references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade,
  foreign key (experiment_id, workspace_id, owner_user_id) references public.krypton_ai_experiments(id, workspace_id, owner_user_id) on delete set null,
  check ((status in ('pending_review','approved','rejected') and reviewed_at is null) or status in ('implemented','rolled_back') or reviewed_at is not null)
);
create index if not exists krypton_ai_proposals_workspace_status_idx on public.krypton_ai_improvement_proposals(workspace_id, status, created_at desc);

create table if not exists public.krypton_ai_audit_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null,
  owner_user_id uuid not null references auth.users(id) on delete cascade,
  actor_user_id uuid references auth.users(id) on delete set null,
  event_type text not null check (length(trim(event_type)) between 1 and 100),
  entity_type text not null check (length(trim(entity_type)) between 1 and 80),
  entity_id text,
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  foreign key (workspace_id, owner_user_id) references public.krypton_ai_workspaces(id, owner_user_id) on delete cascade
);
create index if not exists krypton_ai_audit_workspace_date_idx on public.krypton_ai_audit_events(workspace_id, created_at desc);

alter table public.krypton_ai_workspaces enable row level security;
alter table public.krypton_ai_memory_items enable row level security;
alter table public.krypton_ai_research_runs enable row level security;
alter table public.krypton_ai_hypotheses enable row level security;
alter table public.krypton_ai_experiments enable row level security;
alter table public.krypton_ai_evaluations enable row level security;
alter table public.krypton_ai_improvement_proposals enable row level security;
alter table public.krypton_ai_audit_events enable row level security;

create policy "krypton_ai_workspaces_select_own" on public.krypton_ai_workspaces for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_workspaces_insert_own" on public.krypton_ai_workspaces for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_workspaces_update_own" on public.krypton_ai_workspaces for update to authenticated using ((select auth.uid()) = owner_user_id) with check ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_workspaces_delete_own" on public.krypton_ai_workspaces for delete to authenticated using ((select auth.uid()) = owner_user_id);

create policy "krypton_ai_memory_select_own" on public.krypton_ai_memory_items for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_memory_insert_own" on public.krypton_ai_memory_items for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_memory_update_own" on public.krypton_ai_memory_items for update to authenticated using ((select auth.uid()) = owner_user_id) with check ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_memory_delete_own" on public.krypton_ai_memory_items for delete to authenticated using ((select auth.uid()) = owner_user_id);

create policy "krypton_ai_research_select_own" on public.krypton_ai_research_runs for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_research_insert_own" on public.krypton_ai_research_runs for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_research_update_own" on public.krypton_ai_research_runs for update to authenticated using ((select auth.uid()) = owner_user_id) with check ((select auth.uid()) = owner_user_id);

create policy "krypton_ai_hypotheses_select_own" on public.krypton_ai_hypotheses for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_hypotheses_insert_own" on public.krypton_ai_hypotheses for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_hypotheses_update_own" on public.krypton_ai_hypotheses for update to authenticated using ((select auth.uid()) = owner_user_id) with check ((select auth.uid()) = owner_user_id);

create policy "krypton_ai_experiments_select_own" on public.krypton_ai_experiments for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_experiments_insert_own" on public.krypton_ai_experiments for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_experiments_update_own" on public.krypton_ai_experiments for update to authenticated using ((select auth.uid()) = owner_user_id) with check ((select auth.uid()) = owner_user_id);

create policy "krypton_ai_evaluations_select_own" on public.krypton_ai_evaluations for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_evaluations_insert_own" on public.krypton_ai_evaluations for insert to authenticated with check ((select auth.uid()) = owner_user_id);

create policy "krypton_ai_proposals_select_own" on public.krypton_ai_improvement_proposals for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_proposals_insert_own" on public.krypton_ai_improvement_proposals for insert to authenticated with check ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_proposals_update_own" on public.krypton_ai_improvement_proposals for update to authenticated using ((select auth.uid()) = owner_user_id) with check ((select auth.uid()) = owner_user_id);

create policy "krypton_ai_audit_select_own" on public.krypton_ai_audit_events for select to authenticated using ((select auth.uid()) = owner_user_id);
create policy "krypton_ai_audit_insert_own" on public.krypton_ai_audit_events for insert to authenticated with check ((select auth.uid()) = owner_user_id);

revoke all on public.krypton_ai_workspaces from anon;
revoke all on public.krypton_ai_memory_items from anon;
revoke all on public.krypton_ai_research_runs from anon;
revoke all on public.krypton_ai_hypotheses from anon;
revoke all on public.krypton_ai_experiments from anon;
revoke all on public.krypton_ai_evaluations from anon;
revoke all on public.krypton_ai_improvement_proposals from anon;
revoke all on public.krypton_ai_audit_events from anon;

grant select, insert, update, delete on public.krypton_ai_workspaces to authenticated;
grant select, insert, update, delete on public.krypton_ai_memory_items to authenticated;
grant select, insert, update on public.krypton_ai_research_runs to authenticated;
grant select, insert, update on public.krypton_ai_hypotheses to authenticated;
grant select, insert, update on public.krypton_ai_experiments to authenticated;
grant select, insert on public.krypton_ai_evaluations to authenticated;
grant select, insert, update on public.krypton_ai_improvement_proposals to authenticated;
grant select, insert on public.krypton_ai_audit_events to authenticated;
grant usage, select on sequence public.krypton_ai_audit_events_id_seq to authenticated;
