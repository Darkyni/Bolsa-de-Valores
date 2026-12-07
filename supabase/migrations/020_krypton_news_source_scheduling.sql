alter table public.krypton_ai_news_sources
  add column if not exists poll_interval_minutes integer not null default 60
  check (poll_interval_minutes between 5 and 1440);
