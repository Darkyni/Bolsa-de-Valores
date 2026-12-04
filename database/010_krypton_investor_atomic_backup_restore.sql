-- Atomic, owner-scoped restoration of a versioned Krypton Investor portfolio backup.
-- The privileged implementation lives in a non-exposed schema; the public RPC wrapper
-- runs as invoker and is executable only by authenticated users.

create table if not exists public.investor_backup_imports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  fingerprint char(32) not null,
  portfolio_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, fingerprint),
  foreign key (portfolio_id, user_id)
    references public.investor_portfolios(id, user_id) on delete restrict
);
alter table public.investor_backup_imports enable row level security;
revoke all on table public.investor_backup_imports from public, anon, authenticated;

create schema if not exists krypton_private;
revoke all on schema krypton_private from public, anon;
grant usage on schema krypton_private to authenticated;

create or replace function krypton_private.restore_investor_portfolio_backup(p_payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, krypton_private
as $$
declare
  v_user uuid := auth.uid();
  v_fingerprint text;
  v_existing_portfolio uuid;
  v_source_portfolio_id uuid;
  v_new_portfolio uuid;
  v_asset_map jsonb := '{}'::jsonb;
  v_transaction_map jsonb := '{}'::jsonb;
  v_item jsonb;
  v_old_id text;
  v_asset_id uuid;
  v_transaction_id uuid;
  v_reversal_id uuid;
  v_asset_count integer := 0;
  v_transaction_count integer := 0;
  v_snapshot_count integer := 0;
  v_goal_count integer := 0;
  v_income_count integer := 0;
  v_name text;
  v_currency text;
  v_is_default boolean;
begin
  if v_user is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;
  if jsonb_typeof(p_payload) <> 'object'
    or p_payload->>'format' <> 'krypton-investor-backup'
    or p_payload->>'version' <> '1'
    or jsonb_typeof(p_payload->'portfolio') <> 'object'
  then
    raise exception 'Unsupported or invalid Krypton Investor backup' using errcode = '22023';
  end if;

  if jsonb_typeof(p_payload->'assets') <> 'array'
    or jsonb_typeof(p_payload->'transactions') <> 'array'
    or jsonb_typeof(p_payload->'snapshots') <> 'array'
    or jsonb_typeof(p_payload->'goals') <> 'array'
    or jsonb_typeof(p_payload->'incomeEvents') <> 'array'
  then
    raise exception 'Backup arrays are missing or invalid' using errcode = '22023';
  end if;

  if jsonb_array_length(p_payload->'assets') > 500
    or jsonb_array_length(p_payload->'transactions') > 20000
    or jsonb_array_length(p_payload->'snapshots') > 5000
    or jsonb_array_length(p_payload->'goals') > 500
    or jsonb_array_length(p_payload->'incomeEvents') > 5000
  then
    raise exception 'Backup exceeds the supported restoration limits' using errcode = '22023';
  end if;

  v_source_portfolio_id := nullif(p_payload->'portfolio'->>'id', '')::uuid;
  v_name := nullif(btrim(p_payload->'portfolio'->>'name'), '');
  v_currency := upper(coalesce(nullif(p_payload->'portfolio'->>'base_currency', ''), 'BRL'));
  if v_source_portfolio_id is null or v_name is null or length(v_name) > 80
    or v_currency !~ '^[A-Z]{3}$'
  then
    raise exception 'Backup portfolio metadata is invalid' using errcode = '22023';
  end if;

  v_fingerprint := md5(p_payload::text);
  perform pg_advisory_xact_lock(hashtext(v_user::text || ':' || v_fingerprint));

  select portfolio_id into v_existing_portfolio
  from public.investor_backup_imports
  where user_id = v_user and fingerprint = v_fingerprint;
  if v_existing_portfolio is not null then
    return jsonb_build_object(
      'status', 'already_imported',
      'portfolioId', v_existing_portfolio,
      'message', 'Este arquivo já foi restaurado anteriormente nesta conta.'
    );
  end if;

  select not exists (
    select 1 from public.investor_portfolios
    where user_id = v_user and is_default = true and archived_at is null
  ) into v_is_default;

  insert into public.investor_portfolios(user_id, name, base_currency, is_default)
  values (v_user, left(v_name || ' (restaurada)', 80), v_currency, v_is_default)
  returning id into v_new_portfolio;

  -- Reuse an existing same-owner asset when class, symbol and currency match.
  for v_item in select value from jsonb_array_elements(p_payload->'assets')
  loop
    v_old_id := nullif(v_item->>'id', '');
    if v_old_id is null then raise exception 'Asset without source ID in backup'; end if;

    select id into v_asset_id
    from public.investor_assets
    where user_id = v_user
      and asset_class = v_item->>'asset_class'
      and symbol = upper(v_item->>'symbol');

    if v_asset_id is not null then
      if not exists (
        select 1 from public.investor_assets
        where id = v_asset_id and currency = upper(coalesce(v_item->>'currency','BRL'))
      ) then
        raise exception 'Existing asset % has a conflicting currency', upper(v_item->>'symbol');
      end if;
    else
      insert into public.investor_assets(
        user_id, asset_class, symbol, name, issuer, currency, metadata
      ) values (
        v_user,
        v_item->>'asset_class',
        upper(v_item->>'symbol'),
        v_item->>'name',
        nullif(v_item->>'issuer',''),
        upper(coalesce(nullif(v_item->>'currency',''),'BRL')),
        case when jsonb_typeof(v_item->'metadata') = 'object' then v_item->'metadata' else '{}'::jsonb end
      ) returning id into v_asset_id;
      v_asset_count := v_asset_count + 1;
    end if;
    v_asset_map := v_asset_map || jsonb_build_object(v_old_id, v_asset_id::text);
  end loop;

  -- Insert original ledger entries first so reversals can be remapped safely.
  for v_item in
    select value from jsonb_array_elements(p_payload->'transactions')
    where value->>'reversal_of' is null
    order by value->>'happened_at', value->>'id'
  loop
    v_old_id := nullif(v_item->>'id','');
    if v_old_id is null then raise exception 'Transaction without source ID in backup'; end if;
    v_asset_id := case when nullif(v_item->>'asset_id','') is null then null
      else nullif(v_asset_map->>(v_item->>'asset_id'),'')::uuid end;
    if nullif(v_item->>'asset_id','') is not null and v_asset_id is null then
      raise exception 'Transaction references an asset missing from the backup';
    end if;

    insert into public.investor_transactions(
      user_id, portfolio_id, asset_id, transaction_type, quantity, unit_price,
      gross_amount, fees, taxes, currency, fx_to_base, happened_at, notes, idempotency_key
    ) values (
      v_user, v_new_portfolio, v_asset_id, v_item->>'transaction_type',
      coalesce(nullif(v_item->>'quantity','')::numeric,0),
      nullif(v_item->>'unit_price','')::numeric,
      (v_item->>'gross_amount')::numeric,
      coalesce(nullif(v_item->>'fees','')::numeric,0),
      coalesce(nullif(v_item->>'taxes','')::numeric,0),
      upper(coalesce(nullif(v_item->>'currency',''),'BRL')),
      coalesce(nullif(v_item->>'fx_to_base','')::numeric,1),
      (v_item->>'happened_at')::timestamptz,
      nullif(v_item->>'notes',''),
      'restore:' || v_fingerprint || ':' || v_old_id
    ) returning id into v_transaction_id;
    v_transaction_map := v_transaction_map || jsonb_build_object(v_old_id, v_transaction_id::text);
    v_transaction_count := v_transaction_count + 1;
  end loop;

  -- Reversals retain their link to the newly restored original transaction.
  for v_item in
    select value from jsonb_array_elements(p_payload->'transactions')
    where value->>'reversal_of' is not null
    order by value->>'happened_at', value->>'id'
  loop
    v_old_id := nullif(v_item->>'id','');
    v_reversal_id := nullif(v_transaction_map->>(v_item->>'reversal_of'),'')::uuid;
    if v_old_id is null or v_reversal_id is null then
      raise exception 'Reversal references an original transaction missing from the backup';
    end if;
    v_asset_id := case when nullif(v_item->>'asset_id','') is null then null
      else nullif(v_asset_map->>(v_item->>'asset_id'),'')::uuid end;
    if nullif(v_item->>'asset_id','') is not null and v_asset_id is null then
      raise exception 'Reversal references an asset missing from the backup';
    end if;

    insert into public.investor_transactions(
      user_id, portfolio_id, asset_id, transaction_type, quantity, unit_price,
      gross_amount, fees, taxes, currency, fx_to_base, happened_at, notes,
      idempotency_key, reversal_of
    ) values (
      v_user, v_new_portfolio, v_asset_id, v_item->>'transaction_type',
      coalesce(nullif(v_item->>'quantity','')::numeric,0),
      nullif(v_item->>'unit_price','')::numeric,
      (v_item->>'gross_amount')::numeric,
      coalesce(nullif(v_item->>'fees','')::numeric,0),
      coalesce(nullif(v_item->>'taxes','')::numeric,0),
      upper(coalesce(nullif(v_item->>'currency',''),'BRL')),
      coalesce(nullif(v_item->>'fx_to_base','')::numeric,1),
      (v_item->>'happened_at')::timestamptz,
      nullif(v_item->>'notes',''),
      'restore:' || v_fingerprint || ':' || v_old_id,
      v_reversal_id
    ) returning id into v_transaction_id;
    v_transaction_map := v_transaction_map || jsonb_build_object(v_old_id, v_transaction_id::text);
    v_transaction_count := v_transaction_count + 1;
  end loop;

  for v_item in select value from jsonb_array_elements(p_payload->'snapshots')
  loop
    insert into public.investor_portfolio_snapshots(
      user_id, portfolio_id, reference_date, invested_capital, market_value,
      cash_balance, accrued_income, currency, valuation_source
    ) values (
      v_user, v_new_portfolio, (v_item->>'reference_date')::date,
      (v_item->>'invested_capital')::numeric, (v_item->>'market_value')::numeric,
      (v_item->>'cash_balance')::numeric, (v_item->>'accrued_income')::numeric,
      upper(coalesce(nullif(v_item->>'currency',''),'BRL')),
      coalesce(v_item->>'valuation_source','imported')
    );
    v_snapshot_count := v_snapshot_count + 1;
  end loop;

  for v_item in select value from jsonb_array_elements(p_payload->'goals')
  loop
    -- A portfolio backup restores only goals explicitly linked to that portfolio.
    if nullif(v_item->>'portfolio_id','')::uuid = v_source_portfolio_id then
      insert into public.investor_goals(
        user_id, portfolio_id, name, target_amount, current_amount, currency, target_date, status
      ) values (
        v_user, v_new_portfolio, v_item->>'name',
        (v_item->>'target_amount')::numeric,
        coalesce(nullif(v_item->>'current_amount','')::numeric,0),
        upper(coalesce(nullif(v_item->>'currency',''),'BRL')),
        nullif(v_item->>'target_date','')::date,
        coalesce(v_item->>'status','active')
      );
      v_goal_count := v_goal_count + 1;
    end if;
  end loop;

  for v_item in select value from jsonb_array_elements(p_payload->'incomeEvents')
  loop
    v_asset_id := case when nullif(v_item->>'asset_id','') is null then null
      else nullif(v_asset_map->>(v_item->>'asset_id'),'')::uuid end;
    if nullif(v_item->>'asset_id','') is not null and v_asset_id is null then
      raise exception 'Income event references an asset missing from the backup';
    end if;
    insert into public.investor_income_events(
      user_id, portfolio_id, asset_id, income_type, estimated_amount, actual_amount,
      currency, ex_date, payment_date, status, notes
    ) values (
      v_user, v_new_portfolio, v_asset_id, v_item->>'income_type',
      (v_item->>'estimated_amount')::numeric,
      nullif(v_item->>'actual_amount','')::numeric,
      upper(coalesce(nullif(v_item->>'currency',''),'BRL')),
      nullif(v_item->>'ex_date','')::date,
      nullif(v_item->>'payment_date','')::date,
      coalesce(v_item->>'status','expected'),
      nullif(v_item->>'notes','')
    );
    v_income_count := v_income_count + 1;
  end loop;

  insert into public.investor_backup_imports(user_id, fingerprint, portfolio_id)
  values (v_user, v_fingerprint, v_new_portfolio);

  return jsonb_build_object(
    'status', 'imported',
    'portfolioId', v_new_portfolio,
    'counts', jsonb_build_object(
      'newAssets', v_asset_count,
      'transactions', v_transaction_count,
      'snapshots', v_snapshot_count,
      'goals', v_goal_count,
      'incomeEvents', v_income_count
    )
  );
end;
$$;

revoke all on function krypton_private.restore_investor_portfolio_backup(jsonb) from public, anon;
grant execute on function krypton_private.restore_investor_portfolio_backup(jsonb) to authenticated;

create or replace function public.investor_restore_portfolio_backup(p_payload jsonb)
returns jsonb
language sql
security invoker
set search_path = pg_catalog, public, krypton_private
as $$
  select krypton_private.restore_investor_portfolio_backup(p_payload);
$$;

revoke all on function public.investor_restore_portfolio_backup(jsonb) from public, anon;
grant execute on function public.investor_restore_portfolio_backup(jsonb) to authenticated;
