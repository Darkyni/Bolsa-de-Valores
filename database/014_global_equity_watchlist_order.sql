alter table public.global_equity_watchlist
  add column if not exists display_order integer not null default 0;

with ranked as (
  select id, row_number() over (partition by user_id order by created_at asc, id asc) - 1 as position
  from public.global_equity_watchlist
)
update public.global_equity_watchlist as target
set display_order = ranked.position
from ranked
where target.id = ranked.id
  and target.display_order = 0;

create index if not exists global_equity_watchlist_user_order_idx
  on public.global_equity_watchlist(user_id, display_order asc, created_at asc);

drop policy if exists global_equity_watchlist_update_own on public.global_equity_watchlist;
create policy global_equity_watchlist_update_own
  on public.global_equity_watchlist
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

grant update on public.global_equity_watchlist to authenticated;
