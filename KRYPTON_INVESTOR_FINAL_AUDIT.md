# Krypton Investor — auditoria de conclusão

Data: 2026-12-04  
Repositório: `Darkyni/Bolsa-de-Valores`  
Branch integrada: `main`  
Commit de merge: `74b9e35ae567fe0def0f5ff476bb765f1302c74f`  
PR #17: integrado  
Supabase: `eckyuuwvwaeanrdmrupa` (Bolsa de Valores)  
Projeto Vercel: `bolsa-de-valores` (`prj_AeET6Ajy0DLZyLLJheX6q8RtXJEv`)

## Resumo executivo

O Krypton Investor foi integrado ao código principal da Bolsa de Valores pelo PR #17. A integração usa o mesmo repositório, projeto Vercel e projeto Supabase; não foi criado um segundo banco.

O menu global e a página inicial incluem acesso ao Krypton Investor. As rotas privadas `/login` e `/investor` estão presentes no código integrado.

**Estado: integrado ao GitHub `main`, mas a publicação de produção está bloqueada temporariamente pela quota diária da API de deployments da Vercel. Não declarar o site principal atualizado até existir deployment Production READY no commit de merge.**

## Infraestrutura e integração verificadas

- PR #17 foi marcado como pronto para revisão e integrado com sucesso.
- Commit de merge em `main`: `74b9e35ae567fe0def0f5ff476bb765f1302c74f`.
- CI do PR #17: sucesso, run #813.
- CI do commit de merge: sucesso, run #814; TypeScript, testes, ESLint, npm audit e build de produção concluídos.
- Preview da branch de desenvolvimento: READY no commit `dc2e42ad82087cdf3952b267bf1a1ec66fa37c28`, que é o head integrado pelo merge.
- A tentativa de criar deployment Production para o commit de merge foi recusada pela Vercel com HTTP 402 `api-deployments-free-per-day`; retry informado em 24 horas.
- O último deployment Production encontrado ainda usa o commit anterior `d2aca2eadfabf3ea02553a96ef13b81704273c1c`.
- O projeto Vercel tem os domínios `bolsa-de-valores-henna.vercel.app` e `bolsa-de-valores-orbita-edde.vercel.app`, além do alias da branch principal.
- Variáveis públicas Supabase foram confirmadas em Development, Preview e Production. Nenhum valor de chave é registrado aqui.
- Supabase correto: `https://eckyuuwvwaeanrdmrupa.supabase.co`.

## Funcionalidades presentes no código integrado

- Login/cadastro, callback de confirmação, logout, renovação de sessão e recuperação/redefinição de senha.
- Proteção de `/investor` e redirecionamento para login.
- Carteiras, ativos, operações e histórico paginado.
- Livro append-only, idempotência e reversões vinculadas.
- Consolidação de posições por custo médio, caixa e resultados realizados/não realizados.
- Cotações de referência para classes/tickers cobertos e fallback manual identificado.
- Conversão cambial com bloqueio de valoração incompleta.
- Alocação e concentração por ativo/classe/moeda.
- Desempenho Modified Dietz entre snapshots.
- Metas, calendário manual de rendimentos e confirmação idempotente.
- Simulador de 1–20 anos com inflação e custos hipotéticos.
- Exportação JSON e restauração atômica por RPC autenticada, criando nova carteira sem substituir a existente.
- Interface responsiva com modo claro/escuro e links de navegação para o módulo na plataforma principal.

## Banco e segurança

- Nove tabelas privadas de investidor, incluindo recibos de importação de backup.
- RLS habilitado e 23 políticas conforme auditoria anterior.
- Grants de menor privilégio, chaves estrangeiras compostas por proprietário, livro append-only e trilha de auditoria.
- Migrations 004 a 012 registradas no Supabase.
- Supabase Security Advisor: sem findings de segurança na consulta de 2026-12-04.
- Runtime Errors Vercel: nenhum erro encontrado na janela consultada de 24 horas.
- Advisor de performance: 16 avisos informativos de índices ainda não utilizados; não são vulnerabilidades e não devem ser removidos sem análise de carga e plano de consulta.

## Pendências que impedem declarar 100% concluído

1. Testes E2E autenticados de cadastro, confirmação, login, logout, recuperação e redefinição com contas não produtivas.
2. Teste de isolamento RLS entre duas contas de teste independentes, incluindo tentativas diretas de leitura/escrita cruzada.
3. Teste positivo de round-trip de backup/restauração, idempotência e rollback em ambiente não produtivo.
4. Confirmar allowlist de redirect URLs do Supabase Auth para os domínios finais e Preview.
5. Snapshots diários ainda dependem do primeiro acesso completo do usuário; não há worker/Cron server-side independente.
6. QA visual real em navegador, desktop/mobile, ambos os temas e WCAG 2.2 AA.
7. Abrir e testar as rotas no deployment de produção do commit de merge depois que a quota Vercel liberar a publicação.
8. Testes financeiros adicionais com casos sintéticos e revisão independente das metodologias.

## Decisão

A integração de código no `main` foi concluída. A versão de produção ainda não foi atualizada porque a Vercel bloqueou a criação do deployment por quota diária. Os testes automatizados passaram, mas os fluxos E2E e QA visual permanecem pendentes. Não declarar o produto 100% pronto para uso real até fechar esses itens.

 
## Atualização — automação diária de snapshots (2026-12-04)

- [x] Adicionado endpoint server-side `/api/cron/investor-snapshots` na branch `feature/krypton-investor-release-hardening`.
- [x] Endpoint usa Supabase service-role somente no servidor, com autorização Bearer validada por `CRON_SECRET`.
- [x] A rotina pagina carteiras, ativos e transações, calcula o ledger, consulta as mesmas rotas de cotação/câmbio da aplicação e só grava snapshots com cobertura completa.
- [x] Escrita idempotente por `portfolio_id,reference_date`; carteiras sem valoração completa são ignoradas e erros são contabilizados sem expor dados pessoais.
- [x] Adicionado `vercel.json` com execução diária às 23:55 UTC (20:55 em America/Recife).
- [x] Criado `CRON_SECRET` como variável sensível somente em Production; `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` já estavam presentes em Production.
- [x] CI #823 da branch de hardening passou: TypeScript, testes, ESLint, npm audit e build.
- [ ] O endpoint e a agenda ainda não estão ativos em Production: dependem de novo deployment, bloqueado temporariamente pela quota diária da Vercel.
- [ ] Teste HTTP autenticado do Cron e conferência da primeira execução real permanecem pendentes após o deploy.

A rotina diária de acesso do usuário continua como fallback no frontend; o Cron server-side será o mecanismo independente depois que a configuração for publicada em Production.
