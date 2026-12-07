-- Restrict the new private Krypton news tables to their intended roles.
-- Public-schema defaults on this project otherwise grant broad table privileges
-- to anon and authenticated; RLS remains the row-level boundary for signed-in users.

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
