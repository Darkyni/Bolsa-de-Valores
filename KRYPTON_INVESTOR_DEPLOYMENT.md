# Krypton Investor — implantação

## Alvos

- Projeto Vercel: `bolsa-de-valores`
- Repositório: `Darkyni/Bolsa-de-Valores`
- Branch: `feature/krypton-investor-foundation`
- Supabase: `eckyuuwvwaeanrdmrupa`

## Variáveis

Necessárias no ambiente de execução:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

Ambas foram verificadas em Preview e Production. Development local deve usar arquivo local ignorado pelo Git ou variáveis configuradas no ambiente de desenvolvimento. Nunca publicar service-role/secret key em variáveis `NEXT_PUBLIC_*`.

## Estado no registro desta implantação

- Head: `f8bf7250b89b9be878778257089f2bde0e604ce6`.
- Deployment Preview associado ao head: criado, estado QUEUED na última consulta.
- Deployment READY anterior: commit `38b84a201220232e3d7885d5b81336f7b77d7e35`; não valida alterações posteriores.
- PR #17: aberto e draft.
- Production não foi alterada.

## Supabase Auth

Configurar/confirmar URLs permitidas para:
- URL de produção do domínio do app.
- URL Preview estável ou hosts Preview efetivamente usados.

Os fluxos de confirmação e recuperação usam `/auth/callback` e depois `/auth/reset-password`. A confirmação do allowlist e o recebimento real dos e-mails continuam pendentes.

## Publicação

Após CI aprovado e Preview READY:
1. Abrir `/login` e `/investor`.
2. Testar sessão anônima e autenticada.
3. Testar recuperação e confirmação de e-mail.
4. Inspecionar logs e erros de runtime.
5. Fazer QA visual em desktop/mobile e temas.
6. Só promover para Production após autorização expressa do proprietário.

Não fazer merge nem deploy de produção automaticamente.


## Atualização 2026-12-04 — restauração atômica

- Migrations adicionais registradas no Supabase: `krypton_investor_atomic_backup_restore` e `krypton_investor_backup_import_visibility`.
- O RPC público é invoker e só autenticados podem executá-lo; a rotina privilegiada reside em `krypton_private`, fora do schema exposto.
- A importação cria nova carteira, remapeia ativos e reversões, é transacional e idempotente por usuário/arquivo.
- A UI valida o JSON e exige confirmação antes de restaurar.
- A restauração ainda precisa de teste positivo com backup sintético em conta não produtiva. Não declarar validada apenas pela existência do RPC.

## Atualização de implantação — 2026-12-04

- Código validado no GitHub Actions: commit `945a7d41a28e08834d92bca24b1211ac117c74f4`.
- Variáveis públicas Supabase presentes nos ambientes Preview e Production; valores não são registrados neste documento.
- Preview READY mais recente ainda corresponde a um commit anterior, não ao commit validado.
- Tentativa de criar Preview manual para o head atual foi recusada pela Vercel: `api-deployments-free-per-day`, retry informado em 24 horas.
- Nenhum deploy Production ou merge foi executado.

Após o limite ser liberado: criar Preview para o head mais recente, confirmar READY, inspecionar `/login` e `/investor`, testar Auth e logs. A allowlist de redirect URLs no Supabase Auth deve conter o domínio final e o Preview efetivamente usado.

## Variáveis verificadas — 2026-12-04

As duas variáveis públicas Supabase estão configuradas em **Development, Preview e Production**. Development foi completado nesta rodada com os valores públicos já utilizados por Preview. Nenhum valor foi exposto na documentação.

A existência das variáveis não comprova autenticação ponta a ponta; o teste depende de uma publicação Preview atual e de conta de teste não produtiva.
