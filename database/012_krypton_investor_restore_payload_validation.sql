-- Make RPC validation null-safe before invoking the atomic privileged restore routine.
create or replace function public.investor_restore_portfolio_backup(p_payload jsonb)
returns jsonb
language plpgsql
security invoker
set search_path = pg_catalog, public, krypton_private
as $$
begin
  if p_payload is null
    or jsonb_typeof(p_payload) is distinct from 'object'
    or p_payload->>'format' is distinct from 'krypton-investor-backup'
    or p_payload->>'version' is distinct from '1'
    or jsonb_typeof(p_payload->'portfolio') is distinct from 'object'
    or jsonb_typeof(p_payload->'assets') is distinct from 'array'
    or jsonb_typeof(p_payload->'transactions') is distinct from 'array'
    or jsonb_typeof(p_payload->'snapshots') is distinct from 'array'
    or jsonb_typeof(p_payload->'goals') is distinct from 'array'
    or jsonb_typeof(p_payload->'incomeEvents') is distinct from 'array'
  then
    raise exception 'Backup inválido: formato, versão ou coleções obrigatórias ausentes.' using errcode = '22023';
  end if;

  return krypton_private.restore_investor_portfolio_backup(p_payload);
end;
$$;

revoke all on function public.investor_restore_portfolio_backup(jsonb) from public, anon;
grant execute on function public.investor_restore_portfolio_backup(jsonb) to authenticated;
