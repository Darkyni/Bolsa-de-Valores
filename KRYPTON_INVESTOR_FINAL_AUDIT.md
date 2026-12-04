# Krypton Investor — auditoria de conclusão

Data: 2026-12-04  
Repositório: `Darkyni/Bolsa-de-Valores`  
Branch: `feature/krypton-investor-foundation`  
Supabase: `eckyuuwvwaeanrdmrupa` (Bolsa de Valores)

## Resumo executivo

A fundação patrimonial está implementada e integrada ao banco Supabase existente. O livro append-only, RLS, cálculos de posição, cotações de referência, alocação, desempenho, metas, calendário manual, simulação e exportação JSON estão presentes. A recuperação de senha foi adicionada nesta rodada.

**Não declarar pronto para produção:** autenticação ainda precisa de testes reais de ponta a ponta, restauração de backup não está habilitada, snapshots automáticos não estão ativos, QA visual em navegador não foi concluído e a versão Preview mais recente ainda precisa finalizar build/inspeção.

## Infraestrutura verificada

- PR #17 aberto, draft, mergeable; sem merge.
- Head verificado: `f8bf7250b89b9be878778257089f2bde0e604ce6`.
- Supabase correto: `https://eckyuuwvwaeanrdmrupa.supabase.co`.
- Oito tabelas privadas com RLS habilitado.
- Seis migrations registradas: core, integrity fixes, archive integrity, privilege hardening, archive write lock e query performance.
- Variáveis públicas Supabase confirmadas em Preview e Production; nenhum valor secreto documentado.
- Preview mais recente para o head `f8bf725` foi criado e estava QUEUED na última consulta.

## Funcionalidades implementadas no código

- Login/cadastro e callback de confirmação de e-mail.
- Recuperação de senha e tela de definição de nova senha (adicionadas nesta rodada).
- Rotas privadas e refresh de sessão via middleware.
- Carteiras, ativos, operações e histórico paginado.
- Consolidação por média ponderada, posições, caixa e resultado realizado.
- Cotações de referência para cobertura suportada e preço manual com indicação.
- Valoração em moeda base com verificação de cobertura de câmbio/cotações.
- Snapshots sob demanda; bloqueia valoração incompleta.
- Alocação e concentração quando a cobertura é completa.
- Retorno histórico Modified Dietz entre snapshots.
- Metas, calendário manual de rendimentos e confirmação idempotente.
- Simulador com inflação e taxa hipotética.
- Exportação JSON local versionada.

## Segurança e banco

- RLS nas oito tabelas.
- Relações compostas por proprietário.
- Livro de operações append-only.
- Idempotência e reversões vinculadas.
- Auditoria via trigger restrito.
- Carteiras arquivadas preservam histórico e bloqueiam novas gravações relacionadas.
- Migração 009 otimizou predicates RLS e adicionou sete índices de FK.
- Supabase Security check: concluído, sem issues de segurança na última consulta.

## Pendências / riscos remanescentes

1. Testes autenticados reais de cadastro, confirmação, login, logout, recuperação e redefinição.
2. Teste RLS entre duas contas de teste em ambiente não produtivo.
3. Conferir allowlist de redirects do Supabase Auth para Preview e domínio final.
4. Importação/restauração atômica foi implementada por RPC restrita e UI; teste positivo de round-trip ainda pendente.
5. Snapshots automáticos não estão ativos; geração atual é manual e depende de dados de preço/câmbio verificados.
6. QA visual de navegador, mobile/desktop, temas e WCAG 2.2 AA ainda não comprovado.
7. A versão Preview do head atual precisa chegar a READY e ser inspecionada; a versão READY anterior não valida o código mais novo.
8. CI do head atual estava em execução na última consulta.
9. Testes financeiros com casos reais anonimizados e revisão independente ainda pendentes.

## Decisão

**Estado: implementação avançada, não liberada para produção.** Não houve alteração de Production, merge ou criação de usuário de teste em dados reais.


## Atualização 2026-12-04 — restauração atômica

- Migrations adicionais registradas no Supabase: `krypton_investor_atomic_backup_restore` e `krypton_investor_backup_import_visibility`.
- O RPC público é invoker e só autenticados podem executá-lo; a rotina privilegiada reside em `krypton_private`, fora do schema exposto.
- A importação cria nova carteira, remapeia ativos e reversões, é transacional e idempotente por usuário/arquivo.
- A UI valida o JSON e exige confirmação antes de restaurar.
- A restauração ainda precisa de teste positivo com backup sintético em conta não produtiva. Não declarar validada apenas pela existência do RPC.

## Atualização final — 2026-12-04

Commit de código validado: `945a7d41a28e08834d92bca24b1211ac117c74f4`.

- A autenticação agora inclui recuperação e redefinição de senha; callback e login protegem redirecionamentos.
- Importação/restauração de backup foi implementada por RPC atômica e autenticada. A UI cria uma carteira nova, sem substituir dados existentes.
- Todos os conjuntos usados no histórico e backup são paginados.
- Snapshots diários são gerados automaticamente quando o usuário abre a carteira e há cobertura completa de cotação/câmbio. Um cron server-side independente ainda não está ativo.
- Banco tem nove tabelas privadas, todas com RLS, 23 policies e migrations até `krypton_investor_restore_payload_validation`.
- Security Advisor sem findings de segurança.
- CI #792 passou: npm audit 0 vulnerabilidades, TypeScript, 90 testes/22 arquivos, ESLint e build.

### Pendências de release

- Não existem usuários em `auth.users` para testar signup, confirmação, login/logout, recuperação e isolamento entre duas contas sem criar dados de teste em produção.
- Teste positivo de restauração precisa de uma conta não produtiva.
- Confirmar allowlist de redirect URLs do Supabase Auth.
- Implementar/validar Cron server-side e QA visual real (mobile/desktop, claro/escuro, acessibilidade).
- Vercel bloqueou nova publicação com `api-deployments-free-per-day`; retry em 24h. Preview READY antigo não corresponde ao commit validado.

**Conclusão da auditoria:** implementação avançada e CI aprovado; não declarar pronto para produção.

## Atualização de ambientes

As duas variáveis públicas Supabase foram verificadas em Development, Preview e Production na Vercel. Development foi completado nesta rodada com os valores públicos de Preview. Isso não publica uma nova versão nem substitui o teste de login.
