-- Private-by-default access for Krypton World Intelligence tables.
-- This project has broad public-schema default grants; revoke them explicitly
-- for these workspace-scoped records and grant only the operations required.

revoke all privileges on table
  public.krypton_ai_news_sources,
  public.krypton_ai_news_articles,
  public.krypton_ai_news_ingest_runs
from public, anon, authenticated;

grant select, insert, update, delete
  on table public.krypton_ai_news_sources
  to authenticated;

grant select
  on table public.krypton_ai_news_articles,
             public.krypton_ai_news_ingest_runs
  to authenticated;

grant all privileges
  on table public.krypton_ai_news_sources,
             public.krypton_ai_news_articles,
             public.krypton_ai_news_ingest_runs
  to service_role;
