# Auditoria visual — Bolsa de Valores + Krypton Investor

## Escopo inventariado

Rotas de página encontradas no código da branch `feature/platform-visual-system-refresh`:

- `/` — visão geral
- `/login` — autenticação
- `/auth/reset-password` — redefinição de senha
- `/investor` — Krypton Investor (área privada)
- `/markets` — visão de mercado
- `/equities` — ações
- `/fiis` — fundos imobiliários
- `/funds` — fundos
- `/fixed-income` — renda fixa
- `/crypto` — criptoativos
- `/economy` — economia
- `/opportunities` — oportunidades
- `/analysis-lab` — laboratório de análise
- `/watchlist` — lista de observação
- `/news` — notícias
- `/data-sources` — fontes de dados
- `/calendar` — calendário
- `/academy` — academia
- `/glossary` — glossário
- `/[module]` — rota dinâmica de módulo

Também foram identificadas rotas de API para cotações, histórico, indicadores, fundos, notícias, oportunidades, atualização e snapshots do investidor. Rotas de API não foram contabilizadas como páginas visuais.

## Alterações iniciadas

- Criada camada global `app/design-system.css`, carregada após os estilos existentes.
- Consolidada uma paleta com tokens claros e escuros, superfícies, tipografia, espaçamento, bordas, sombras e foco.
- Refinados alinhamento, largura do conteúdo, cartões, botões, campos, tabelas, navegação e painéis.
- Criada hierarquia específica para a tela de autenticação, com espaçamento explícito entre ações secundárias.
- Corrigida a regra mobile legada que zerava o espaçamento entre as ações da barra superior.
- Preservada a lógica de autenticação, a camada Supabase, os cálculos financeiros e as políticas RLS.

## Situação de validação

| Verificação | Situação |
|---|---|
| Inventário inicial de rotas de página | Concluído por inspeção do código |
| Camada global de design system | Implementada inicialmente |
| Ajuste de espaçamento de autenticação e barra superior | Implementado no código |
| TypeScript | Executado no CI; resultado aguardando conclusão do workflow |
| Testes unitários | Executados no CI; resultado aguardando conclusão do workflow |
| ESLint | Executado no CI; resultado aguardando conclusão do workflow |
| Build de produção | Em execução no último estado consultado |
| Inspeção visual real desktop/mobile | Pendente |
| Tema claro e escuro em navegador real | Pendente |
| Testes visuais com sessão de investidor de teste | Pendente |
| Publicação em produção | Não autorizada nesta etapa; aguarda QA |

## Limitações e regras

A leitura de CSS e do código não substitui a inspeção de páginas renderizadas. Não declarar a auditoria visual concluída até que as rotas relevantes sejam abertas em navegador real nos dois temas e em larguras desktop/mobile. Não usar dados reais de investidores em testes visuais. Nenhum serviço pago, alteração de banco ou modificação de RLS faz parte desta etapa.
