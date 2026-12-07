alter table public.krypton_ai_news_articles
  add column if not exists search_document tsvector
  generated always as (
    to_tsvector('simple'::regconfig, coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(content_excerpt,''))
  ) stored;
drop index if exists public.krypton_ai_news_articles_search_idx;
create index if not exists krypton_ai_news_articles_search_idx
  on public.krypton_ai_news_articles using gin(search_document);
