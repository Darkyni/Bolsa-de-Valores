# Krypton Investor — segurança

## Projeto e escopo

- Aplicação: `Darkyni/Bolsa-de-Valores`
- Supabase correto: `eckyuuwvwaeanrdmrupa`
- Commit integrado: `74b9e35ae567fe0def0f5ff476bb765f1302c74f`
- PR #17 integrado em `main`.

Nenhum segundo banco foi criado para o investidor.

## Controles implementados

- Nove tabelas privadas relacionadas ao módulo, com RLS habilitado.
- Políticas restritas ao papel autenticado e à propriedade via `auth.uid()`.
- Foreign keys compostas para impedir vínculos entre registros de proprietários diferentes.
- Grants explícitos de menor privilégio.
- Livro de operações append-only; usuário não pode editar/apagar transações existentes diretamente.
- Idempotência e reversões vinculadas.
- Audit log sem INSERT direto por usuários; trigger restrito registra operações.
- Carteiras arquivadas preservam o histórico e bloqueiam gravações relacionadas.
- Importação de backup autenticada, atômica e isolada em schema privado para a rotina privilegiada.
- Chaves administrativas permanecem server-side; não usar service-role em componentes cliente ou variáveis `NEXT_PUBLIC_*`.

## Verificações executadas

- Migrations 004 a 012 registradas no projeto Supabase correto.
- Supabase Security Advisor em 2026-12-04: sem findings de segurança.
- Verificação agregada de issues Supabase: checks de segurança, performance e saúde concluídos.
- Vercel Runtime Errors na janela de 24h consultada: nenhum erro agregado encontrado.
- npm audit no GitHub Actions #814: passou no limite configurado; run concluído com sucesso.

## Avisos informativos de performance

O advisor retornou 16 avisos INFO de índices ainda não utilizados. Isso não é finding de segurança. Não remover índices de integridade/foreign keys apenas por não haver uso registrado em uma base ainda sem carga; revisar planos e volume real antes de qualquer remoção.

## Testes comportamentais ainda pendentes

- Duas contas não produtivas independentes para testes A/B.
- Tentativas de leitura, alteração e exclusão cruzada entre usuários.
- Acesso anônimo versus autenticado.
- Tentativas diretas de alterar/apagar o ledger e inserir audit log.
- Sessão expirada, callback, confirmação e recuperação de senha.
- Restauração positiva, repetição idempotente e rollback após falha.

Não foram criadas contas de teste em produção. O projeto Auth estava sem usuários durante a verificação anterior; os testes precisam ocorrer em ambiente não produtivo controlado.

## Limitações

Security Advisor sem findings não substitui teste comportamental de RLS, revisão independente ou validação de fluxos reais. Não declarar segurança absoluta. Nenhum segredo deve ser exibido em logs, documentação, código cliente ou resposta ao usuário.

 
## Automação diária — segurança server-side

- Endpoint protegido `/api/cron/investor-snapshots` exige `Authorization: Bearer <CRON_SECRET>` e compara o segredo em tempo constante.
- `CRON_SECRET` foi criado como variável sensível somente em Production.
- A rotina usa `SUPABASE_SERVICE_ROLE_KEY` apenas no runtime Node server-side; nunca é importada em componentes cliente nem prefixada com `NEXT_PUBLIC_`.
- As consultas são limitadas às carteiras ativas e os snapshots são idempotentes por carteira/data.
- Falhas por carteira não expõem IDs ou conteúdo financeiro na resposta agregada.
- O código passou CI #823. O teste autenticado em runtime e a primeira execução do Cron ainda dependem da publicação Production, bloqueada pela quota diária da Vercel.
