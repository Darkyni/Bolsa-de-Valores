-- Idempotent, tenant-scoped link from a memory note to its source article.
create unique index if not exists krypton_ai_news_articles_id_workspace_owner_key
  on public.krypton_ai_news_articles(id, workspace_id, owner_user_id);
alter table public.krypton_ai_memory_items
  add column if not exists source_record_id uuid;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'krypton_ai_memory_source_record_fk') then
    alter table public.krypton_ai_memory_items
      add constraint krypton_ai_memory_source_record_fk
      foreign key (source_record_id, workspace_id, owner_user_id)
      references public.krypton_ai_news_articles(id, workspace_id, owner_user_id)
      on delete cascade;
  end if;
end $$;
create unique index if not exists krypton_ai_memory_source_record_unique
  on public.krypton_ai_memory_items(source_record_id);
