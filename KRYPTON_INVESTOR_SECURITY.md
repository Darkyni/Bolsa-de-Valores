# Krypton Investor — segurança

## Controles implementados

- Oito tabelas de investidor com RLS habilitado.
- Policies de acesso restritas a `authenticated` e propriedade via `auth.uid()`.
- Foreign keys compostas vinculam registros ao mesmo proprietário.
- Grants explícitos de menor privilégio.
- Livro de transações sem UPDATE/DELETE para usuário autenticado.
- Audit log sem INSERT direto de usuários; trigger restrito registra operações.
- Reversões vinculadas e chave idempotente.
- Carteiras arquivadas bloqueiam novas operações, snapshots e eventos associados.
- Chaves privadas não são usadas em variáveis públicas.
- Migração 009 otimiza avaliação de RLS e cobre sete FKs com índices.

## Verificação

Na última verificação:
- Security checks do Supabase: completos.
- Issues de segurança: lista vazia.
- RLS habilitado nas oito tabelas.
- Nenhuma alteração de dados de produção ou criação de usuários de teste realizada.

## Testes ainda necessários

- A/B isolation com duas contas não produtivas.
- Acesso anônimo versus autenticado.
- Tentativas diretas de INSERT/UPDATE/DELETE em registros alheios.
- Tentativa de alterar/apagar o ledger e inserir audit log diretamente.
- Fluxo de sessão expirada, recuperação de senha e callback de e-mail.

## Limitações

A lista vazia do Security Advisor não substitui testes comportamentais de RLS nem uma revisão independente. O teste de duas contas ainda não foi realizado. Nunca disponibilizar service-role/secret key no cliente.


## Atualização 2026-12-04 — restauração atômica

- Migrations adicionais registradas no Supabase: `krypton_investor_atomic_backup_restore` e `krypton_investor_backup_import_visibility`.
- O RPC público é invoker e só autenticados podem executá-lo; a rotina privilegiada reside em `krypton_private`, fora do schema exposto.
- A importação cria nova carteira, remapeia ativos e reversões, é transacional e idempotente por usuário/arquivo.
- A UI valida o JSON e exige confirmação antes de restaurar.
- A restauração ainda precisa de teste positivo com backup sintético em conta não produtiva. Não declarar validada apenas pela existência do RPC.

## Atualização de segurança — 2026-12-04

- Nove tabelas privadas com RLS ativo e 23 políticas.
- Migrations 009–012 otimizam predicates RLS, cobrem FKs compostas, adicionam import receipt privado e RPC de restauração.
- RPC público é SECURITY INVOKER e apenas authenticated pode executar; implementação privilegiada está em `krypton_private`, schema não exposto, com verificação explícita de `auth.uid()`.
- Anon não pode executar o RPC nem ler a tabela de recibos; authenticated lê somente os próprios recibos. Sem grants diretos de INSERT/UPDATE/DELETE na tabela de recibos.
- Restauração remapeia IDs, mantém reversões, grava operações através dos triggers normais e é atômica/idempotente.
- Supabase Security Advisor sem findings de segurança após as migrations.

Limitações: não há contas Auth para testes A/B; o round-trip positivo de restore precisa de ambiente não produtivo. A ausência de findings não substitui os testes comportamentais.
