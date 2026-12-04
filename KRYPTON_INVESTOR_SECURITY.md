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
