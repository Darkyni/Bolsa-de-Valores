# Krypton Investor — implantação e integração

## Alvos oficiais

- Repositório: `Darkyni/Bolsa-de-Valores`
- Projeto Vercel: `bolsa-de-valores`
- Projeto Supabase: `eckyuuwvwaeanrdmrupa`
- Domínio principal preservado: `https://bolsa-de-valores-henna.vercel.app`
- Outro domínio associado ao mesmo projeto: `https://bolsa-de-valores-orbita-edde.vercel.app`
- Rotas do investidor: `/login` e `/investor`

Não criar um segundo projeto Vercel ou Supabase para o Krypton Investor. O módulo é parte da aplicação Bolsa de Valores.

## Integração Git

- PR #17: integrado.
- Branch de destino: `main`.
- Commit de merge: `74b9e35ae567fe0def0f5ff476bb765f1302c74f`.
- CI do merge: run #814 concluído com sucesso.
- Branch de desenvolvimento original: `feature/krypton-investor-foundation`.
- Branch de continuidade de hardening: `feature/krypton-investor-release-hardening`.

## Variáveis de ambiente

Verificadas em Vercel:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

As duas variáveis públicas estão presentes em Development, Preview e Production. Também há variáveis server-side do Supabase no ambiente Production, incluindo `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY`; seus valores não devem ser impressos, copiados para o cliente ou registrados neste documento.

Nunca usar `NEXT_PUBLIC_` em uma chave service-role/secret.

## Deploy e bloqueio atual

- Preview da branch integrada: READY no commit `dc2e42ad82087cdf3952b267bf1a1ec66fa37c28`, URL: `https://bolsa-de-valores-git-feature-krypton-investo-0e420c-orbita-edde.vercel.app`.
- Esse Preview contém o código do PR que foi integrado em `main`; ainda não comprova o deployment de Production.
- O deployment Production mais recente encontrado usa commit anterior `d2aca2eadfabf3ea02553a96ef13b81704273c1c`.
- Criação de deployment Production para o commit de merge `74b9e35ae567fe0def0f5ff476bb765f1302c74f` foi bloqueada pela Vercel com HTTP 402: `api-deployments-free-per-day`, retry em 24 horas.
- Não atribuir domínio Production ao Preview e não declarar a publicação concluída enquanto o domínio principal não apontar para um deployment Production READY com o commit integrado.

## Próximos passos após a quota liberar

1. Criar deployment Production a partir de `main` no commit `74b9e35ae567fe0def0f5ff476bb765f1302c74f` ou de um commit posterior validado.
2. Aguardar estado READY e confirmar SHA do deployment.
3. Confirmar que os domínios principais apontam para o deployment correto.
4. Testar `/`, `/equities`, `/login` e `/investor`.
5. Testar sessão anônima e autenticada com conta de teste não produtiva.
6. Verificar confirmação e recuperação de e-mail, logs e erros de runtime.
7. Executar QA visual em desktop/mobile, claro/escuro e acessibilidade.

## Supabase Auth redirect allowlist

Confirmar no painel de Auth URLs:
- Domínio de produção principal.
- Domínios adicionais realmente utilizados.
- URL Preview estável ou host de Preview selecionado para teste.

Os fluxos usam `/auth/callback` e `/auth/reset-password`. A presença das variáveis de ambiente não comprova o envio de e-mail nem o funcionamento E2E.

## Status

Código integrado no `main`; CI aprovado; publicação Production pendente por limite da Vercel; testes E2E e QA visual pendentes.

 
## Automação de snapshots — branch de continuidade

- Endpoint: `/api/cron/investor-snapshots`.
- Agenda em `vercel.json`: `55 23 * * *` UTC (20:55 no fuso America/Recife).
- `CRON_SECRET` criado como variável sensível no ambiente Production.
- `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` estão configuradas em Production e são usadas apenas no servidor.
- O endpoint autentica o cabeçalho Bearer, pagina os dados, usa as rotas internas de cotações/câmbio, exige cobertura completa e faz upsert idempotente.
- CI #823 da branch `feature/krypton-investor-release-hardening`: aprovado.

A agenda só será registrada/ativada depois que essa branch for integrada e um novo deployment Production for concluído. Não testar o endpoint de Preview com o segredo de produção nem expor qualquer chave em cliente.
