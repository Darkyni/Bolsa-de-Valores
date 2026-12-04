# Krypton Investor — relatório de testes

Data: 2026-12-04

## GitHub Actions

### PR #17 — run #813
**Status: SUCESSO**

- TypeScript: aprovado.
- Testes unitários: aprovados.
- ESLint: aprovado.
- npm audit com limite low: aprovado.
- Build de produção: aprovado.

### Commit de merge — run #814
Commit: `74b9e35ae567fe0def0f5ff476bb765f1302c74f`

- TypeScript: aprovado.
- Testes unitários: aprovados.
- ESLint: aprovado.
- npm audit com limite low: aprovado.
- Build de produção: aprovado.

## Supabase

- Projeto correto: `eckyuuwvwaeanrdmrupa`.
- Migrations 004 a 012 registradas.
- Nove tabelas privadas e RLS habilitado.
- Security Advisor: sem findings de segurança.
- Performance advisor: 16 avisos informativos de índices não utilizados; nenhuma alteração destrutiva foi feita.
- Teste negativo de payload incompleto de backup havia sido rejeitado sem persistir dados.

## Vercel

- Preview da branch integrada: READY, commit `dc2e42ad82087cdf3952b267bf1a1ec66fa37c28`.
- Production ainda aponta para deployment de commit anterior.
- Tentativa de criar Production para o commit de merge: bloqueada por HTTP 402 `api-deployments-free-per-day`; retry em 24 horas.
- Runtime Errors: nenhum erro agregado na janela de 24 horas consultada.
- Acesso HTTP/visual às rotas não pôde ser verificado nesta sessão; a rede de inspeção externa não resolveu DNS e não houve QA de navegador real.

## Testes ainda não executados / não comprovados

- Signup e confirmação de e-mail.
- Login/logout e persistência/renovação de sessão.
- Recuperação e redefinição de senha com entrega real de e-mail.
- Isolamento RLS entre duas contas não produtivas.
- Operações financeiras ponta a ponta com dataset sintético.
- Restauração positiva/round-trip, repetição idempotente e rollback em ambiente de teste.
- Execução de snapshot diária independente sem usuário abrir a carteira.
- QA visual desktop/mobile, temas claro/escuro, teclado e WCAG 2.2 AA.
- Teste das rotas no domínio principal após o novo deployment Production.

## Conclusão

Os testes automatizados e o build passaram no commit integrado. Isso não equivale a aprovação E2E nem a uma liberação completa. A publicação Production está bloqueada pela quota da Vercel e os testes manuais listados continuam pendentes.

 
## Automação de snapshots — CI #823

Branch: `feature/krypton-investor-release-hardening`  
Commit: `75cb6a6242110f2e23df4188b6262bf6a30ed7db`

- TypeScript: aprovado.
- Testes unitários: aprovados.
- ESLint: aprovado.
- npm audit: aprovado.
- Build de produção: aprovado.

O teste automatizado confirma compilação e qualidade estática. Ainda não confirma execução HTTP autenticada do endpoint, chamadas externas em produção nem a primeira execução agendada. Esses testes ficam pendentes até o deploy Production, atualmente bloqueado pela quota Vercel.
