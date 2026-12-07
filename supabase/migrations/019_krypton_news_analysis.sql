alter table public.krypton_ai_news_articles
  add column if not exists analysis_status text not null default 'pending'
    check (analysis_status in ('pending','analyzed','failed','skipped')),
  add column if not exists ai_summary text,
  add column if not exists claim_analysis jsonb not null default '{}'::jsonb
    check (jsonb_typeof(claim_analysis) = 'object'),
  add column if not exists model_name text,
  add column if not exists analyzed_at timestamptz,
  add column if not exists analysis_error text;
create index if not exists krypton_ai_news_articles_analysis_due_idx
  on public.krypton_ai_news_articles(analysis_status, fetched_at)
  where analysis_status = 'pending';
