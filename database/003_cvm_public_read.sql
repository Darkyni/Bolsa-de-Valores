-- Public read-only access to CVM-derived datasets under the CVM portal's ODbL terms.
-- Keep ingestion_runs private; only the server-side worker may write or inspect it.

insert into public.data_sources (id, name, publisher, source_url, license_name, attribution, refresh_expectation, enabled, reviewed_at)
values
  ('cvm_fi_registry', 'Cadastro de Fundos, Classes e Subclasses', 'Comissão de Valores Mobiliários',
   'https://dados.cvm.gov.br/dataset/fi-cad', 'ODbL 1.0',
   'Fonte: Comissão de Valores Mobiliários (CVM) — Dados Abertos. Base derivada sujeita à ODbL 1.0.',
   'Atualização diária declarada pela CVM; sujeito a atrasos do portal', true, now()),
  ('cvm_fi_daily', 'Informe Diário de Fundos', 'Comissão de Valores Mobiliários',
   'https://dados.cvm.gov.br/dataset/fi-doc-inf_diario', 'ODbL 1.0',
   'Fonte: Comissão de Valores Mobiliários (CVM) — Dados Abertos. Base derivada sujeita à ODbL 1.0.',
   'Atualização diária declarada pela CVM; sujeito a atrasos do portal', true, now())
on conflict (id) do update set name = excluded.name, publisher = excluded.publisher,
  source_url = excluded.source_url, license_name = excluded.license_name,
  attribution = excluded.attribution, refresh_expectation = excluded.refresh_expectation,
  enabled = excluded.enabled, reviewed_at = excluded.reviewed_at;

-- Negative quota observations can appear in the source; preserve them and require explicit quality filters in return analytics.
alter table public.cvm_fund_daily drop constraint if exists cvm_fund_daily_quota_value_check;

-- CVM data is openly published. Expose read-only rows, never ingestion/audit internals.
drop policy if exists "Public read data sources" on public.data_sources;
create policy "Public read data sources" on public.data_sources
  for select to anon, authenticated using (enabled = true);

drop policy if exists "Public read CVM fund classes" on public.cvm_fund_classes;
create policy "Public read CVM fund classes" on public.cvm_fund_classes
  for select to anon, authenticated using (true);

drop policy if exists "Public read CVM fund daily" on public.cvm_fund_daily;
create policy "Public read CVM fund daily" on public.cvm_fund_daily
  for select to anon, authenticated using (true);

grant select on public.data_sources, public.cvm_fund_classes, public.cvm_fund_daily to anon, authenticated;
revoke insert, update, delete on public.data_sources, public.cvm_fund_classes, public.cvm_fund_daily from anon, authenticated;
revoke all on public.ingestion_runs from anon, authenticated;
