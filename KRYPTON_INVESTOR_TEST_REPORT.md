# Krypton Investor — relatório de testes

## CI previamente aprovado

No commit `38b84a201220232e3d7885d5b81336f7b77d7e35`, o workflow Quality gates terminou com sucesso:
- instalação limpa;
- auditoria de dependências;
- TypeScript;
- testes unitários;
- ESLint;
- build de produção.

## Código mais recente

Head atual no registro: `f8bf7250b89b9be878778257089f2bde0e604ce6`.

O workflow para este head estava em execução na última consulta. Não considerar o resultado do commit anterior como validação do código novo.

## Banco de dados

- Migrações 004 a 009 registradas.
- Oito tabelas privadas, RLS habilitado.
- Sete índices de FKs compostas adicionados.
- Security check completo sem issues na última consulta.

## Testes manuais pendentes

- Signup e confirmação de e-mail.
- Login/logout.
- Recuperação e redefinição de senha.
- Isolamento RLS entre duas contas não produtivas.
- Operações financeiras de ponta a ponta com dados sintéticos.
- Restauração de backup (não implementada/habilitada).
- Snapshots automáticos (não implementados/ativos).
- QA visual em desktop/mobile, modo claro/escuro e acessibilidade.

## Limitação de inspeção

A abertura das rotas Preview via navegador de inspeção não foi possível nesta sessão. O deployment mais recente estava QUEUED; não houve comprovação visual nem teste de runtime de `/login` e `/investor`.


## Atualização 2026-12-04 — restauração atômica

- Migrations adicionais registradas no Supabase: `krypton_investor_atomic_backup_restore` e `krypton_investor_backup_import_visibility`.
- O RPC público é invoker e só autenticados podem executá-lo; a rotina privilegiada reside em `krypton_private`, fora do schema exposto.
- A importação cria nova carteira, remapeia ativos e reversões, é transacional e idempotente por usuário/arquivo.
- A UI valida o JSON e exige confirmação antes de restaurar.
- A restauração ainda precisa de teste positivo com backup sintético em conta não produtiva. Não declarar validada apenas pela existência do RPC.

## Atualização de testes — 2026-12-04

### GitHub Actions #792 — aprovado
Commit de código: `945a7d41a28e08834d92bca24b1211ac117c74f4`.

- npm audit: 0 vulnerabilidades.
- TypeScript: aprovado.
- Unit tests: 90 aprovados em 22 arquivos.
- ESLint: aprovado.
- Build de produção: aprovado.

### Supabase
- Nove tabelas com RLS ativo e 23 políticas.
- Security Advisor sem findings de segurança.
- Payload de backup incompleto rejeitado; contadores de carteiras/recibos permaneceram em zero após o teste negativo.

### Pendências de testes manuais
- Signup, confirmação de e-mail, login/logout, recuperação e redefinição de senha.
- RLS entre duas contas não produtivas; `auth.users` estava vazio no projeto na última verificação.
- Restauração positiva/round-trip, repetição idempotente e rollback em ambiente não produtivo.
- Cron server-side.
- QA visual real em mobile/desktop, claro/escuro e acessibilidade.
- Preview atual: nova publicação bloqueada pela quota diária da Vercel; o Preview READY anterior é de commit antigo.
