# Development status — 0.10.0

Updated: 2026-11-28

## Product objective
A standalone, Portuguese-language financial intelligence and education platform. It monitors real financial/economic information, explains investment products and risks, compares scenarios and supports hypothetical tracking. It is not a broker, custodian, order router or personalized investment-advice service. Data must carry source, reference date, freshness and licensing status; missing or stale values must never be disguised as current. The interface must be intuitive for beginners without sacrificing analytical depth.

## Implemented in code
- [x] Quantitative performance engine: cumulative and annualized price return, sample volatility, maximum drawdown, best/worst period, positive/negative periods, sample coverage and interpretation warnings.
- [x] Comparable-asset ranking engine with explicit weighted metrics, min-max normalization, comparability groups and eligibility/exclusion ledger. No live ranking is published without verified licensed observations.
- [x] Provider-neutral market-data contract with provenance, currency, quality, status, timestamps, delay and explicit unavailable states.
- [x] /economy: official BCB SGS macroeconomic indicators and historical charts (CDI 4389, Selic 432, IPCA 433 and USD/BRL 1).
- [x] Dashboard: reuses the live official macroeconomic indicators component instead of showing hard-coded empty market cards.
- [x] /funds: CVM fund/class search UI, optional filters for type, classification and situation, latest report metrics and historical chart.
- [x] CVM latest report summary selects the latest competence and aggregates only additive subclass measures; quota value and investor count are withheld when multiple subclasses prevent valid aggregation.
- [x] CVM search enrichment now batches daily observations for the visible result set in one request instead of making one request per fund. CNPJs are normalized before grouping; separate classes are never mixed.
- [x] CVM ingestion worker, read-only API and scheduled workflow prepared; actual Supabase setup, migrations and first ingestion remain unverified.
- [x] /academy: 12 lessons in six tracks, local progress and integrated spaced-repetition self-assessment with due dates and review queue count.
- [x] /news: official Banco Central news feed API and UI. Only headlines/summary and links from BCB domain are shown; full content remains on the official site.
- [x] /calendar: official Copom meeting dates published by BCB for December 2026 and calendar year 2027. This is not yet a complete IBGE/Tesouro/CVM/corporate/global calendar.
- [x] /data-sources: provider configuration transparency. Environment-variable presence is not a live health or licensing check.
- [x] /markets, /equities, /fiis, /fixed-income and /crypto: dedicated asset-class pages with provider status and real quote/history interfaces.
- [x] brapi.dev: server-side Brazilian equity quote integration (free tier; documented ~30-minute delay, 15k calls/month, one asset/request, up to 3 months history).
- [x] brapi.dev: FII simple quote path for tickers covered by its free public endpoint; broader FII indicators and history depend on plan.
- [x] brapi.dev: public Treasury Direct indicative rates/prices for the three-title free sample; each result displays its own base date.
- [x] Kraken public Spot API: keyless exchange-specific crypto tickers for supported USD pairs, explicitly not represented as a global market average.
- [x] Equity/FII 3-month daily history endpoint using adjustedClose when provided; interactive chart is available from the module page.
- [x] /glossary, /watchlist, dashboard navigation, methodology and data-source documentation.
- [x] Automated tests added for market-data contracts, performance, rankings, fixed-income engines, spaced repetition, latest CVM summary and batched grouping, RSS parsing and Copom calendar.

## Validation and deployment
- [ ] Full npm run typecheck, npm test, npm run lint and npm run build have not been executed successfully in a dependency-enabled environment.
- [ ] Production deployment of PR #2 is blocked by the Vercel build-rate-limit response; no live update is confirmed.
- [ ] GitHub Actions run was not returned for the PR head; typecheck, tests, lint and build still need a successful run.
- [ ] Browser, responsive and WCAG 2.2 AA checks remain pending.
- [ ] Supabase migrations 001–003 and CVM ingestion have not been verified against a live project.
- [ ] GitHub Actions ingestion workflow secrets and scheduled run remain unverified.

## Pending modules and next work
- [ ] Official B3 licensed redistribution feed, corporate actions and full dividend/fundamental datasets; brapi is an independent aggregator and not a licensed B3 redistributor.
- [ ] Fund detailed profiles, peer groups and total-return analysis with distribution adjustments; do not treat NAV growth as return.
- [ ] Broader fixed-income curves, full Tesouro series and issuer-specific CDB/LCI/LCA/debenture terms.
- [ ] Crypto global coverage, BRL FX conversion, historical charts and redistribution-rights review; current Kraken quotes are exchange-specific USD pairs.
- [ ] Connect eligible live data to ranking/screener; no fabricated or unlicensed rankings.
- [ ] Expand news beyond BCB only after official source/feed verification and source terms review.
- [ ] Expand economic calendar to IBGE, Tesouro, CVM, corporate disclosures and global events with explicit source/timezone.
- [ ] Academy adaptive diagnostics, scored assessments and durable per-account review queue.
- [ ] Auth, cloud persistence, account security, observability, load/performance tests and production release review.

## Data and safety limitations
- BCB SGS is the only currently connected macroeconomic data source. The BCB news route uses an official RSS feed endpoint and validates article links to the BCB domain; availability must be confirmed in deployment.
- Copom dates are copied from published BCB calendars/communiqués and may be revised. No time is shown unless the source provides it.
- CVM data is not displayed until Supabase is configured, migrations are applied and ingestion succeeds.
- Brazilian stock/FII quotes are connected through brapi's free-tier endpoints with coverage and delay restrictions; this is not an official B3 feed.
- Treasury Direct has a limited public sample via brapi; baseDate must be checked and can be stale.
- Kraken crypto quotes are public, exchange-specific USD pairs; they are not global consolidated prices.
- Broader fund search still requires Supabase/CVM ingestion; broad B3 fundamentals, official B3 licensing, issuer fixed-income and international assets remain pending.
- The CDB comparator uses user-supplied assumptions and simplified tax estimates; it does not model all product terms or tax exceptions.
- Academy progress and watchlist are local to the browser/device.
- The dedicated virtual portfolio and investment comparator routes have been removed by product decision.
- The CVM batched enrichment reads at most 1,000 daily rows for the current result set; large class groups should be monitored for pagination needs before production.

## Release gate
A feature is production-ready only after source/license review, automated tests, integration tests, security/accessibility checks, operational monitoring and successful deployment validation.

## Version
0.10.0 — alternative public market data providers, real quote tables, Treasury Direct indicative rates and equity/FII historical chart.

## 2026-11-28 mobile and product-scope update
- [x] Removed the dedicated `/portfolio` and `/comparison` pages and navigation entries.
- [x] Removed the fixed-income comparison widget from the fixed-income module; that area now focuses on rates, public Treasury references and risk/issuer information.
- [x] Reworked the mobile shell: compact sticky header, horizontal touch navigation, responsive content grids, touch targets, reduced-motion support and safe-area padding.
- [x] Added live dashboard quote overview for equities, FIIs and crypto using the existing server-side provider routes; empty/error states remain explicit and no fallback prices are fabricated.
- [x] Updated market catalog labels to reflect the actual alternative providers and their coverage limitations.
- Deployment remains subject to Vercel account build limits; a successful deployment has not been confirmed.


## 2026-11-28 global FX and provider health cycle
- [x] Added Frankfurter no-key reference FX endpoint with allowlisted currencies, optional date-range support, caching and explicit institutional-reference methodology.
- [x] Added an FX panel to the macroeconomics page with selectable base currency and daily reference rates.
- [x] Reworked provider status to distinguish implemented integrations from verified endpoint reachability.
- [x] Added on-demand HTTP probes for BCB SGS, brapi, Kraken and Frankfurter; the UI reports HTTP status and latency and explicitly warns that endpoint reachability does not validate every symbol or data license.
- [ ] CVM fund search still requires configured Supabase migrations and scheduled ingestion; no unauthenticated full-dataset replacement is assumed.
- [ ] Private fixed-income issuer offers and official B3 redistribution remain unavailable without appropriate data agreements.


## Fallback de criptoativos
- [x] Kraken Spot permanece como fonte primária para pares disponíveis.
- [x] CoinGecko foi integrado como fallback de cotações e histórico agregado quando a Kraken falhar ou não cobrir um ativo.
- [x] O retorno identifica a fonte efetivamente usada; a fonte agregada não é apresentada como preço de exchange.
- [ ] Para estabilidade de uso público, configurar opcionalmente `COINGECKO_DEMO_API_KEY` com uma chave gratuita do plano Demo. Sem chave, o endpoint público pode impor limites dinâmicos.


## 2026-11-28 — correção prioritária de build e módulos B3
- [x] Corrigido erro de sintaxe TypeScript em `app/api/market-data/treasury/route.ts`, que interrompia o typecheck e impedia os testes, lint e build de produção de rodarem.
- [x] Corrigido o endpoint de histórico de FIIs para usar `/api/v2/fii/historical`; o endpoint de ações permanece separado em `/api/v2/stocks/historical`.
- [x] Normalização das respostas do histórico de FIIs e ações, com filtro de janela de 1 ou 3 meses e uso de `adjustedClose` quando fornecido.
- [x] Adicionada consulta de indicadores dos FIIs: preço, VP/cota, P/VP, DY de 1 e 12 meses, cotistas, patrimônio e segmento, com data do informe.
- [x] A página de FIIs agora exibe painel próprio de indicadores e deixa explícita a restrição de cobertura da fonte.
- [x] A consulta de cotações de ações/FIIs agora preserva resultados válidos mesmo quando um dos tickers falha.
- [x] Documentadas as variáveis `BRAPI_API_KEY` e `COINGECKO_DEMO_API_KEY` em `env.example`.
- [ ] O workflow de qualidade precisa concluir typecheck, testes, lint e build após esta correção.
- [ ] A build de produção no Vercel precisa ser confirmada separadamente; não presumir deploy bem-sucedido.
- [ ] Indicadores, histórico avançado, rendimentos e relatórios completos de FIIs podem exigir token/plano brapi compatível; sem token, a brapi limita endpoints avançados a MXRF11 e HGLG11.
- [ ] A chave `BRAPI_API_KEY` deve ser adicionada pelo proprietário em Vercel > Project Settings > Environment Variables (Production e Preview, conforme desejado). Nunca colocar a chave no código ou em variável `NEXT_PUBLIC_*`.


## 2026-11-28 — experiência unificada de ações brasileiras
- [x] Substituída a tela de ações com quatro tickers de demonstração por um catálogo amplo da B3 em uma única página.
- [x] Novo endpoint servidor `/api/market-data/equities`, usando a lista pública da brapi com filtro de ações, busca, setor, ordenação e limite de até 2.000 ativos por consulta.
- [x] Lista em painel com rolagem vertical, pesquisa local por ticker/nome e filtros por setor.
- [x] Cada linha apresenta ticker, empresa, último fechamento e variação percentual informada pela fonte.
- [x] Seleção de um ativo abre no mesmo lugar a cotação individual, volume, valor de mercado, setor e gráfico histórico de 1 ou 3 meses.
- [x] Atualização do catálogo e consulta individual sem navegação para outra página.
- [x] Layout responsivo com lista e painel de detalhes integrados, estados de carregamento/erro e avisos de fonte/atraso.
- [ ] Verificar build, typecheck, testes, lint e deployment Vercel após merge.
- [ ] A lista usa dados públicos de fechamento/variação da brapi; a cotação individual e o histórico podem ter cobertura/limites diferentes. A brapi é agregador independente, não feed oficial B3.


## Ciclo visual 1.0 — identidade unificada (2026-11-28)

- Criado um sistema visual global com identidade própria: roxo profundo e lavanda como eixo de marca, superfícies claras, tipografia DM Sans/Manrope e acento quente reservado a estados e aprendizagem.
- Criado o componente compartilhado `AppShell`, com navegação persistente, agrupamento de módulos, indicação de rota ativa e adaptação para navegação horizontal em telas pequenas.
- Aplicado o shell compartilhado às rotas internas sem alterar a experiência funcional da página inicial nem remover componentes de dados existentes.
- Refinados estilos transversais de painéis, avisos, ações, módulos de mercado e experiência de ações.
- Diretrizes: hierarquia tipográfica clara, densidade controlada, estados de foco acessíveis, feedback discreto, consistência entre módulos e ausência de gráficos/dados fictícios.
- Referências de processo: princípios de clareza, humanização, contexto e co-criação descritos pelo Nubank; uso de tokens, componentes reutilizáveis e governança de design system; trilhas progressivas e organização didática da Alura.
- Próxima etapa: auditoria visual por rota e refinamento de cada experiência (fundos, FIIs, renda fixa, cripto, economia, notícias, calendário, laboratório, academia e glossário), incluindo revisão de estados vazios, loading, erro e mobile.


## Cycle 0.11 — free provider failover and watchlist quotes (2026-11-28)
- [x] Merged PR #14: Capital Agora daily close fallback for Brazilian equity/FII catalogs, selected quotes and FII indicators; optional Bolsai key fallback for equity/FII quotes, FII fundamentals and Treasury Direct.
- [x] BCB official news feed with Capital Agora news aggregator fallback; original article links are retained.
- [x] Shared watchlist actions from equity, FII and crypto modules; browser-tab updates use the same localStorage key.
- [x] Follow-up fix: an empty/invalid brapi quote response is treated as provider failure, so the alternative provider is actually attempted.
- [x] Watchlist can request current available quotes on demand for supported stocks, FIIs and mapped cryptoassets; missing symbols remain explicitly unavailable.
- [ ] The watchlist remains local to this browser/device; no account/cloud sync or automatic alert engine.
- [ ] Capital Agora daily data is not intraday. Respect its published cache, 240 requests/minute/IP, attribution requirement and prohibition on mirroring its full database.
- [ ] Bolsai is optional and only active after `BOLSAI_API_KEY` is set in Vercel/server environment; no key is embedded or assumed.
- [ ] CVM/Supabase ingestion still requires live credentials, applied migrations and a successful scheduled run. The repository workflow alone does not prove the production database is populated.
- [ ] Vercel deployment can be blocked by the account build-rate limit; GitHub CI success does not equal production deployment.


## 2026-11-28 — reformulação de experiência, academia e notícias globais
- [x] PR #15 integrado após TypeScript, testes, ESLint e build do GitHub Actions concluírem com sucesso. O check de Vercel continua sujeito ao limite de builds do plano Hobby.
- [x] Navegação principal simplificada: removidos atalhos redundantes/avançados para Laboratório de análise, Calendário e Glossário; rotas preservadas no projeto.
- [x] Academia ampliada com trilha "Economia sem complicação", cinco aulas de fundamentos: economia e escassez, oferta e procura, inflação, juros/Selic e economia mundial.
- [x] Cada aula nova traz explicação em linguagem simples, exemplo cotidiano, objetivos, teoria, exercício e fontes públicas.
- [x] Notícias ampliadas com feeds institucionais internacionais (Federal Reserve, FMI, BCE e Banco Mundial), mantendo BCB como fonte brasileira primária e Capital Agora como alternativa.
- [x] Criado arquivo educativo de marcos históricos: Grande Depressão, choque do petróleo, Plano Real, crise asiática, crise de 2008, pandemia e choque de commodities de 2022.
- [x] Filtros por região, origem da matéria, data e links para a publicação original; arquivo histórico claramente separado de notícias atuais.
- [x] Valores de criptoativos exibidos em reais usando câmbio de referência USD/BRL do Frankfurter; se a conversão falhar, a interface não mostra o valor USD como se fosse BRL.
- [x] Estimador de valor de cotas para fundos abertos com base no valor de cota informado pela CVM, com aviso de que não é preço de negociação nem mínimo de aplicação.
- [x] Catálogo de FIIs corrigido para acionar fallback também quando a brapi responde sem ativos válidos; erros das fontes são explicitados, sem preencher com zeros.
- [ ] A execução de CI desta nova etapa precisa concluir typecheck, testes, lint e build antes de merge.
- [ ] A disponibilidade efetiva dos quatro feeds globais precisa ser confirmada em ambiente de produção; cada feed pode falhar de forma independente.
- [ ] A base CVM/Supabase depende de variáveis, migrações e ingestão configuradas pelo proprietário; sem isso, não existe preço real de cota para calcular.
- [ ] A publicação Vercel deve ser confirmada separadamente do sucesso do GitHub Actions.


## 2026-11-29 — correção de provedores e fallback sem chaves
- [x] Removidas as chamadas restantes à Bolsai das rotas de FIIs, ações, cotações e Tesouro Direto; a variável `BOLSAI_API_KEY` não é mais requisito nem caminho de fallback.
- [x] Removida a integração Capital Agora das rotas de mercado e notícias após respostas HTTP 403; a aplicação não depende mais desse provedor.
- [x] Catálogo de FIIs: quando a listagem avançada da brapi exige plano/token, a interface usa uma seleção de acompanhamento sem chave e tenta obter preço pelo endpoint público de gráficos do Yahoo Finance. Fundamentos ausentes ficam nulos. A seleção é parcial, não é catálogo integral da B3.
- [x] Ações: fallback sem chave para uma seleção de ações brasileiras, com preço/histórico do Yahoo Finance quando disponível. A lista alternativa não é o universo completo da B3.
- [x] Cotações e históricos individuais de ações/FIIs: Yahoo Finance chart como alternativa sem chave, com aviso de que o endpoint não é oficial e pode mudar ou limitar requisições.
- [x] Indicadores de FIIs: removida a dependência de Bolsai/Capital Agora; o fallback retorna apenas preço/variação e mantém P/VP, DY, patrimônio e cotistas vazios sem fonte validada.
- [x] Tesouro Direto: substituída a dependência da brapi por dados abertos oficiais do Tesouro Transparente (CSV diário, licença ODbL, com atribuição); taxas/preços da manhã e data-base explícitos.
- [x] Notícias brasileiras: BCB continua como fonte primária; se falhar, os feeds globais ainda podem abastecer a página, sem chamada ao Capital Agora.
- [ ] O Yahoo Finance é uma fonte pública não oficial, sem SLA ou garantia de redistribuição; manter cache, limites e rótulo de procedência. Não apresentar seus dados como feed oficial da B3.
- [ ] A lista alternativa de ações/FIIs é uma seleção de acompanhamento, não catálogo completo. Para universo integral com indicadores de todos os papéis será necessário um feed aberto/licenciado validado ou ingestão de dados oficiais.
- [ ] CI e deploy Vercel precisam ser confirmados separadamente; alterações no GitHub não provam que a versão pública já foi atualizada.


## 2026-11-29 — fichas de conhecimento por ativo

- Criado o componente reutilizável `AssetKnowledgePanel`, aberto automaticamente ao selecionar ações, FIIs, criptoativos, fundos regulados e títulos do Tesouro Direto.
- A ficha explica em linguagem simples o que é o ativo, sua função econômica, de onde vêm as receitas ou como funciona o protocolo, principais exposições e riscos.
- Ações: perfis descritivos para os principais tickers da lista, com setor cadastrado quando disponível. A ficha diferencia empresa emissora de gestor de fundo e orienta a consultar governança e formulário de referência.
- FIIs: perfis por estratégia/segmento (recebíveis, logística, shoppings, escritórios, fundos e renda urbana), com alerta de que a descrição setorial não substitui a carteira atual. Administrador e gestor só são mostrados quando o provedor entrega esses campos.
- Fundos abertos: a ficha usa classificação, administrador, gestor e situação já retornados pela base CVM/Supabase. Explica a diferença entre administrador e gestor.
- Criptoativos: perfis educativos para os principais protocolos e esclarecimento de que rede descentralizada não equivale a uma empresa com CEO ou administrador central.
- Tesouro Direto: cada linha pode ser selecionada; a ficha explica o papel do emissor público e o indexador do título.
- Incluídos estilos responsivos para celular e desktop.
- Limitação transparente: a composição individual e atual das carteiras de fundos ainda não foi conectada à interface. A CVM publica os arquivos CDA de composição e diversificação, mas o painel orienta consultar os documentos oficiais e não apresenta exposição típica como se fosse a carteira efetiva. Próxima etapa técnica: ingestão CDA e relatórios gerenciais de FIIs, com data-base, percentuais e origem por posição.
- Limitação transparente: perfis empresariais são material educativo e não substituem formulário de referência, demonstrações financeiras ou comunicados oficiais. CEOs/diretores não são exibidos sem uma fonte atualizada e validada.


## 2026-11-29 — fichas educativas ampliadas e notícias em pt-BR

- Fichas de ações: além de explicar o setor e a atividade, agora descrevem como cada empresa da lista acompanhada gera receita, com exemplos cotidianos de clientes, produtos, serviços, tarifas, aluguéis ou contratos. Incluída lista objetiva do que observar antes de investir: receita, margens, caixa, dívida, concorrência e governança.
- Fichas de FIIs: finalidade, estratégia, forma típica de geração de renda e exemplo simples para fundos de recebíveis e fundos de imóveis. A ficha diferencia estratégia do segmento e carteira efetiva.
- Fundos abertos: acrescentadas explicações para FIDC, FIP, Fiagro, ETF e crédito privado, além das classificações já existentes. Exibe administrador e gestor quando os dados cadastrais estão disponíveis.
- Criptoativos e renda fixa: exemplos de utilidade dos protocolos e funcionamento de títulos públicos, com riscos e itens de análise.
- Corrigida classificação de FIIs desconhecidos: não são mais presumidos como fundos de recebíveis. Quando não há estratégia confirmada, a ficha usa a explicação geral de FII.
- Notícias: substituídos feeds internacionais em inglês por feeds em português de Agência Brasil (Economia e Internacional), InfoMoney e CNN Brasil, mantendo o Banco Central como fonte institucional brasileira.
- Notícias: API revalida feeds a cada 15 minutos e o painel aberto também atualiza automaticamente a cada 15 minutos; cada matéria exibe fonte, região, horário e identificação de português brasileiro.
- A atualização de notícias depende da publicação das fontes externas e de sua disponibilidade. A plataforma não republica o texto integral nem inventa notícias quando um feed falha.
- Limitação mantida: as fichas de FIIs explicam estratégia e tipo de ativo, mas ainda não exibem a lista individual e percentuais atuais de imóveis/CRIs de cada carteira. A ingestão e associação do CDA da CVM por CNPJ permanece como próximo trabalho técnico; o painel não apresenta carteira típica como se fosse a carteira real.

## 2026-11-29 — correção das fichas individualizadas dos ativos

- [x] Corrigido o fallback de ações: tickers que já possuem modelo de receita próprio, mas ainda não tinham perfil descritivo, passam a receber uma ficha derivada do modelo específico daquele ticker em vez da explicação genérica de qualquer ação.
- [x] Para ações sem perfil individual validado, a interface agora declara explicitamente quais informações ainda não foram confirmadas; não atribui atividade econômica presumida.
- [x] Para criptoativos sem documentação individual cadastrada, a ficha deixa de presumir utilidades como staking, governança ou pagamentos e identifica os dados técnicos pendentes.
- [x] Para FIIs sem ticker/segmento confirmado e fundos sem classificação CVM reconhecida, a interface deixa de sugerir uma estratégia ou carteira como se fosse conhecida.
- [x] Fonte de empresas atualizada para o conjunto oficial de Formulários de Referência da CVM, que contém atividades, riscos, administração, estrutura de capital e dados financeiros: https://dados.cvm.gov.br/dataset/cia_aberta-doc-fre
- [x] Fichas de fundos mantêm links para cadastro e composição CVM e distinguem claramente carteira real, estratégia declarada e informação indisponível.
- [ ] Próxima integração de dados reais: ingestão do CDA da CVM por CNPJ/classe, com posições individualizadas, valor de mercado, percentual do PL, competência, origem e sinalização de posições sob confidencialidade. O pipeline atual ingere cadastro e informe diário, mas ainda não ingere CDA.
- [ ] Próxima integração empresarial: extrair e normalizar dados estruturados do Formulário de Referência e demonstrações financeiras por CNPJ/emissor, associando tickers sem correspondência por nome aproximado.
- [ ] A descrição de negócio cadastrada não substitui os números e documentos oficiais mais recentes; a UI não deve rotular conteúdo editorial como dado financeiro em tempo real.


## 2026-12-03 — Krypton Investor foundation (PR #17)

- [x] Confirmed the target database as the existing Supabase project **Bolsa de Valores** (eckyuuwvwaeanrdmrupa). No other Supabase project was changed.
- [x] Applied the krypton_investor_core and krypton_investor_integrity_fixes migrations to that project.
- [x] Created eight private investor tables: profiles, portfolios, assets, transactions, portfolio snapshots, goals, income events and audit log.
- [x] Enabled RLS on all eight tables and verified 22 explicit policies scoped to authenticated and auth.uid().
- [x] Enforced owner consistency with composite foreign keys; transaction ledger is append-only, supports idempotency keys and linked reversals, and writes an audit record through a restricted trigger.
- [x] Added Supabase SSR browser/server clients, session-refresh middleware, email/password sign-in and sign-up, and email confirmation callback.
- [x] Added protected /investor route and first functional UI for creating a portfolio, registering assets, recording transactions and viewing the operation history.
- [x] Added Krypton Investor to desktop and mobile module navigation.
- [x] Confirmed that Vercel Production already has NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY; the public URL points to the confirmed eckyuuwvwaeanrdmrupa.supabase.co host. No environment secret values were exposed.
- [ ] PR #17 is open as a draft; do not merge until GitHub quality gates and the Vercel preview build finish successfully.
- [ ] Preview environment does not reuse Production database credentials; preview login/data isolation has not yet been tested.
- [ ] Test registration, email confirmation, sign-in, sign-out, transaction audit trigger, and two-user RLS isolation with controlled test accounts.
- [ ] Add position consolidation (average cost and realized/unrealized P&L), verified market-price integration, portfolio valuation snapshots and performance history.
- [ ] Complete income calendar, goal progress, allocation/concentration analytics, and scenario simulations.
- [ ] Add import/export, backup/restore validation, accessibility and responsive browser testing before production release.

**Current scope:** this is the persistence/authentication/ledger foundation and first operational slice, not the complete product specification. Market value and total return are intentionally not shown until validated price observations and corporate-action handling are connected.

- [x] Additional integrity migration prevents destructive portfolio deletion: portfolios now have an archive timestamp, transaction/snapshot/income foreign keys restrict hard deletion, and subscriptions/redemptions require an asset reference.

- [x] Hardened table grants after a direct privilege audit: anonymous roles have no table access; authenticated users cannot update/delete ledger transactions or hard-delete portfolios; only intended operations are granted per table.


## 2026-12-04 — Dependency audit gate

- [x] Added a dependency-security report step to the Quality gates workflow. It runs `npm audit --json` after the clean install and prints severity counts, affected package names, vulnerable version ranges, advisory references and whether npm reports an available fix.
- [ ] Review the resulting advisory report and apply only compatible, verified dependency updates; do not use force upgrades without assessing breaking changes.
- [ ] Commit a reproducible lockfile and switch CI to `npm ci` after confirming the resolved dependency tree.


## 2026-12-04 — Investor calculations, market references and planning

- [x] Added a deterministic weighted-average-cost ledger engine with chronological processing, buy/sell/subscription/redemption, cash movements, income, split and bonus handling, realized P&L and recorded FX conversion.
- [x] Prevented automatic consolidation from double-counting linked reversal pairs; the pair is excluded with a visible warning pending manual review of subsequent operations.
- [x] Added safeguards for overselling a position, malformed amounts, missing asset references and mixed currencies in one asset history.
- [x] The private workspace now paginates the full transaction ledger instead of silently calculating from only the latest 100 rows.
- [x] Added reference-price refresh for supported equities, FIIs and mapped cryptoassets through the platform's existing market-data endpoint. Each position shows its source/status and only calculates market value/unrealized P&L when the quote currency matches the asset currency.
- [x] Added private financial goals with progress updates and target dates.
- [x] Added a manual income-event calendar. Confirming a receipt inserts an idempotent transaction into the append-only ledger and updates the event status; foreign-currency receipts request the FX rate for the payment date.
- [x] Fixed dependency advisories by upgrading Vitest to 5.1.2 and overriding PostCSS to a patched release. The latest completed quality run reported 0 vulnerabilities at all severities.
- [x] Latest completed quality run for the feature branch: TypeScript, 73 tests across 18 files, ESLint and production build all succeeded.
- [x] CI now generates a lockfile when absent and uploads it as a short-lived artifact. The next workflow change adds a narrowly scoped commit step on the feature branch; that commit step still needs its own successful run.

### Remaining release gates

- [ ] Verify the lockfile is committed and CI uses `npm ci` from the committed lockfile.
- [ ] Add an investor simulation engine with explicit user assumptions, inflation adjustment and clearly labeled projections (not forecasts).
- [ ] Persist dated valuation snapshots and historical portfolio performance; do not show a total portfolio value while unsupported assets or currency conversions are missing.
- [ ] Add allocation/concentration analysis across asset classes and currencies with transparent coverage.
- [ ] Integrate supported corporate-action/income feeds where source coverage and licensing permit; keep manual event entry available.
- [ ] Test sign-up, email confirmation, sign-in/out, append-only audit behavior and two-user RLS isolation with controlled test accounts in a non-production environment.
- [ ] Perform visual browser QA on mobile/desktop and both themes, accessibility review, import/export and backup/restore tests.
- [ ] Confirm the current Vercel preview deployment for the latest commit. Do not merge or deploy to Production until all release gates pass.

**Important calculation limits:** reference quotes are not available for every asset class or ticker; provider values may be delayed or indicative. Current portfolio-wide market value and total return remain intentionally withheld where a complete, currency-consistent valuation cannot be proven.


## 2026-12-04 — lockfile and scenario simulation

- [x] Generated and committed `package-lock.json` (lockfile v3) after the quality gates succeeded; commit: `d7cfe18a626c3171f363b67a615104d46498e612`.
- [x] Quality workflow now uses `npm ci` whenever the committed lockfile exists; the first clean generation path remains available only for bootstrapping.
- [x] Added a projection engine with monthly contributions, effective annual return, annual fee drag and inflation-adjusted purchasing power for 1–20 years.
- [x] Added editable simulation assumptions to the investor workspace. Results are explicitly illustrative and exclude taxes, spreads, volatility and asset-specific events.
- [x] Added four projection tests covering contributions, inflation, fee drag and invalid inputs.
- [ ] A fresh push-triggered quality run must verify the committed lockfile via `npm ci` and the new simulation UI.
- [ ] Vercel's latest commit check reports a build-rate-limit failure on the Hobby plan; the previous preview may not include the newest investor features until Vercel permits another build.


## 2026-12-04 — snapshots, manual valuation and release status

- [x] Added user-entered manual reference prices in asset metadata for unsupported asset classes/tickers; these are visibly identified as manual and are used only as a fallback when no supported live quote is available.
- [x] Added a currency-consistent portfolio valuation calculator. It requires compatible quote currency for every position and current reference FX for foreign securities and cash balances.
- [x] Added on-demand portfolio snapshots with invested cost basis, market value including cash, cash balance and accumulated income. Snapshots are blocked if quote/FX coverage is incomplete or total market value is invalid.
- [x] Snapshot source is marked manual when at least one manual asset price is included; otherwise it is marked market_feed.
- [x] Added tests for multi-currency valuation, missing quote coverage and missing FX coverage.
- [x] Latest completed branch quality run (commit `0dfa243c84de2015826df883288ec0181095446f`): `npm ci`, TypeScript, 80 tests across 20 files, ESLint and production build succeeded; dependency audit reported 0 vulnerabilities.
- [x] Updated PR #17 to document implemented features and remaining release gates; it remains open and draft.

### Current deployment blocker

- Vercel's latest Preview deployment is stale and the latest branch check reports the Hobby build-rate-limit restriction. The last actual Preview build in the deployment history failed at commit `b048d541611ab2e84e676597a117343b393ff5cc` because that intermediate commit did not yet pass `initialSnapshots` to the client workspace. The server-page prop was fixed in a later commit and the current branch passes CI, but Vercel has not produced a new Preview for the current head.
- Do not treat the stale Preview as the current application and do not merge or deploy to Production until a new Preview build and visual QA are available.

### Remaining release gates

- [ ] Complete allocation/concentration analysis by class and currency, with transparent coverage and no mixed-currency sums.
- [ ] Add a historical performance view that distinguishes market variation from deposits/withdrawals and avoids presenting cash-flow changes as investment return.
- [ ] Add scheduled/automatic snapshots only after reliable market and FX coverage is established.
- [ ] Test authentication and cross-user RLS isolation with controlled non-production accounts; no test accounts have been created in the production project.
- [ ] Finish browser-based mobile/desktop and light/dark visual QA, accessibility checks, import/export, and backup/restore tests.
- [ ] Obtain a fresh Vercel Preview build for the current branch head; resolve the build-rate-limit restriction before deployment.
- [ ] Merge and Production release only after the above gates pass and the owner authorizes release.


## 2026-12-04 — historical performance

- [x] Added a pure performance engine for sequential portfolio snapshots.
- [x] Calculates Modified Dietz period returns, weighting contributions and withdrawals by the time they remained in the portfolio.
- [x] Separates external cash flows (contributions, withdrawals and transfers) from investment activity; buys, sells and income are not misclassified as new external capital.
- [x] Chains valid period returns to show cumulative performance and reports adjusted profit/loss and net external flows.
- [x] Refuses to calculate across snapshots with incompatible currencies or invalid/zero return denominators.
- [x] Added tests for contribution adjustment, withdrawal adjustment, internal transactions, invalid denominators and currency mismatch.
- [x] Added the historical return summary and interval history to the investor workspace.

Important limitations:
- Performance is only available after at least two manually saved snapshots. The first snapshot is the baseline and does not create a return by itself.
- Snapshot dates have daily granularity (the database enforces one snapshot per portfolio per date). Cash flows on the starting snapshot date cannot be ordered precisely against the snapshot intraday; later snapshots should be taken on distinct dates.
- This is Modified Dietz, an approximation between snapshots, not an intraday time-weighted return. Manual prices and reference FX are labeled and affect the quality of the estimate.
- Automated scheduled snapshots and browser visual QA remain release gates.


## 2026-12-04 — private portfolio export

- [x] Added a per-portfolio JSON export containing the portfolio definition, referenced assets, complete loaded transaction ledger, snapshots, associated income events and linked/shared goals.
- [x] Export is generated locally in the browser; no backup file is sent to a third-party service.
- [x] Export is explicitly versioned and labeled as a backup format.
- [x] Implemented atomic JSON backup restore through a restricted authenticated RPC. It validates format/version and collection limits, remaps assets and reversals, creates a new portfolio, records import fingerprints for idempotency, and rolls back the entire operation on any error.
- [ ] Positive end-to-end restore/round-trip testing with a non-production account remains pending.


Performance calculation hardening:
- [x] Cash-flow dates are interpreted in the portfolio's configured Recife timezone, avoiding UTC-midnight misclassification.
- [x] Reversed original/compensating ledger pairs are excluded consistently with the append-only ledger's reversal treatment.
- [x] Added boundary and reversal regression tests.


## 2026-12-04 — validation of current investor branch

- [x] Current head `8183b0853a51dceaf00720a6c6b6807cbf36d7a4`: GitHub Actions completed successfully — `npm ci`, dependency audit threshold, TypeScript, **90 tests across 22 files**, ESLint and production build.
- [x] `npm audit` reports zero vulnerabilities across all severities.
- [x] PR #17 description updated with delivered features and explicit release gates.
- [ ] A fresh Vercel Preview could not be created: Vercel API returned `api-deployments-free-per-day` payment_required, limit exceeded for the day (retry after 24 hours). Existing READY Preview is on an older commit and is not evidence of the current head.


## 2026-12-04 — gestão segura de carteiras e validação atualizada

- [x] Adicionado arquivamento de carteiras pela interface, sem exclusão física e sem apagar operações, fotografias ou eventos relacionados.
- [x] A listagem da área privada filtra carteiras arquivadas; o arquivamento remove a carteira da seleção ativa.
- [x] O arquivamento redefine a carteira como não padrão antes de ocultá-la, permitindo criar uma nova carteira padrão quando necessário.
- [x] O cadastro impede duplicidade de ativo pela combinação classe + ticker normalizado, mantendo a restrição única no banco como última barreira.
- [x] Corrigido texto de interface que ainda dizia que o valor de mercado e a rentabilidade não eram exibidos.
- [x] Código funcional validado no commit `da7d79cd366146122a0af1eec62ee3dfd563af92`; o commit seguinte registra apenas a atualização deste documento.
- [x] GitHub Actions no push e no PR #17: `npm ci`, auditoria (0 vulnerabilidades), TypeScript, 90 testes em 22 arquivos, ESLint e build de produção aprovados.
- [x] O build confirmou a geração das rotas privadas `/investor` e `/login`.

### Pendências reais antes de produção

- [ ] Importação/restauração de backup: não habilitar até existir validação integral e operação atômica que evite restauração parcial do livro append-only.
- [ ] Testar signup, confirmação de e-mail, login/logout e isolamento RLS entre duas contas em ambiente não produtivo.
- [ ] Testar arquivamento com carteiras vazias e com histórico, inclusive a criação posterior de nova carteira padrão.
- [ ] QA visual em navegador real, nos dois temas e em mobile/desktop; a compilação não substitui esse teste.
- [ ] O Preview Vercel READY existente não corresponde ao head atual; a cota de deployments do plano Hobby bloqueia uma nova publicação até a liberação do limite.
- [ ] Não mesclar nem publicar em Production sem concluir os gates e receber autorização explícita do proprietário.


## 2026-12-04 — bloqueio de gravação em carteiras arquivadas

- [x] Identificada uma lacuna: as políticas RLS anteriores ainda permitiam tentativas de inserir operações, fotografias e eventos em carteiras arquivadas por chamadas diretas à API.
- [x] Criada e aplicada a migração `krypton_investor_archive_write_lock` no projeto Supabase Bolsa de Valores (`eckyuuwvwaeanrdmrupa`).
- [x] Operações, fotografias e eventos de renda agora exigem carteira pertencente ao usuário e não arquivada.
- [x] Metas vinculadas a carteira arquivada ficam bloqueadas para criação, edição e exclusão; metas sem carteira continuam permitidas.
- [x] Registros existentes continuam legíveis e preservados; o livro de operações permanece append-only.
- [x] Consultadas as oito políticas atualizadas diretamente em `pg_policies`; todas contêm a verificação de carteira ativa esperada.
- [x] Supabase Security Advisor executado após a migração: nenhum lint de segurança retornado.
- [ ] Teste comportamental de INSERT/UPDATE/DELETE usando sessões de usuário permanece pendente até existir ambiente de teste autenticado não produtivo.


## 2026-12-04 — hardening and auth recovery

- [x] Added migration `krypton_investor_query_performance` to the existing Bolsa de Valores Supabase project. It optimizes investor RLS predicates with scalar `(select auth.uid())` evaluation and adds indexes for the seven composite ownership foreign keys.
- [x] Verified migration registration and all seven indexes directly in PostgreSQL.
- [x] Re-ran Supabase security checks after the migration: security issue list is empty and the security check completed successfully.
- [x] Added password-recovery request to the login form and a dedicated password-reset page that validates the recovery session and requires matching passwords (minimum eight characters).
- [x] Confirmed current branch head: `f8bf7250b89b9be878778257089f2bde0e604ce6`.
- [x] A fresh Vercel Preview deployment was created for this head and entered QUEUED state at the time of this status update. The previous READY Preview on `38b84a2` is not a validation of the new password-recovery changes.
- [ ] GitHub Actions for the current head are still running; do not mark the latest code validated until the final run succeeds.
- [ ] Complete live auth tests (signup, email confirmation, login/logout, recovery, reset) and two-user RLS isolation with non-production accounts.
- [ ] Confirm Supabase Auth redirect allowlist includes the exact Preview host and production domain; do not assume email links work until confirmed.
- [ ] Restore/import remains disabled until atomic restore with ownership and idempotency checks is implemented and tested.
- [ ] Automatic snapshots remain pending: current snapshots are on-demand and no verified server-side quote/FX snapshot worker is active.
- [ ] Visual browser QA in both themes and responsive breakpoints remains pending; the browser inspection endpoint did not expose the Preview pages during this run.
- [ ] The current Preview deployment must reach READY and its /login and /investor routes must be inspected before release.

**Release status:** not production-ready yet. Production has not been changed, PR #17 remains draft, and no merge was performed.


## 2026-12-04 — atomic backup restoration

- [x] Added migration `krypton_investor_atomic_backup_restore`: a dedicated private-schema security-definer routine with a public security-invoker RPC wrapper, callable only by authenticated users.
- [x] The restore validates backup version/shape and size limits, remaps all asset IDs and reversal references, creates a separate restored portfolio, writes ledger rows through the normal audit trigger, and executes atomically.
- [x] Added a per-user backup fingerprint receipt to make repeated imports idempotent; users can read only their own receipts.
- [x] Added the JSON import control to the investor workspace, with file-size/format checks and an explicit confirmation that existing data is not replaced.
- [x] Added migration `krypton_investor_backup_import_visibility` to scope restore receipts to their owner.
- [x] Verified RPC grants: anon cannot execute; authenticated can execute the wrapper; the privileged implementation is isolated in the non-exposed `krypton_private` schema.
- [x] Verified the receipt table has RLS and authenticated SELECT is owner-policy controlled; anon has no SELECT.
- [ ] Positive restore round-trip, duplicate import, rollback-on-invalid-reference and reversal-link tests remain pending in a non-production account.
- [ ] Automatic scheduled snapshots remain unimplemented; manual snapshots require complete quote and FX coverage.

## 2026-12-04 — fechamento técnico da rodada

- [x] Recuperação e redefinição de senha implementadas; callback e login rejeitam caminhos de redirecionamento externos e caminhos com barra invertida.
- [x] Migrações 009–012 aplicadas no Supabase correto: otimização RLS/índices, restauração atômica, visibilidade dos recibos e validação null-safe do payload.
- [x] Restauração JSON disponível na interface. RPC authenticated-only, criação de nova carteira, remapeamento de ativos e reversões, fingerprint por usuário e transação atômica.
- [x] Carregamento paginado de ativos, operações, metas, eventos de renda e snapshots; histórico e backup não ficam limitados ao primeiro lote.
- [x] Captura diária automática na primeira carga completa da carteira no dia, incluindo carteira com caixa; exige cotações e câmbio completos. Não substitui Cron server-side.
- [x] Limpeza de warnings nos módulos de mercado tocados.
- [x] GitHub Actions #792 no commit de código `945a7d41a28e08834d92bca24b1211ac117c74f4`: TypeScript, 90 testes/22 arquivos, ESLint, npm audit (0 vulnerabilidades) e build de produção aprovados.
- [x] Supabase Security Advisor: nenhum finding de segurança; nove tabelas privadas com RLS e 23 políticas.
- [ ] Testes autenticados de ponta a ponta e RLS A/B: `auth.users` estava vazio (0 contas), portanto não foram criados usuários de teste em produção.
- [ ] Round-trip positivo de restauração e teste de rollback em ambiente não produtivo.
- [ ] Cron server-side de snapshots, allowlist Auth, QA visual real e WCAG ainda pendentes.
- [ ] Nova publicação Preview bloqueada pelo limite diário da API Vercel (`api-deployments-free-per-day`, retry informado em 24h). Preview READY antigo não valida o head atual.

**Situação:** código passou no CI, mas produto não liberado para produção. PR #17 continua draft; nenhuma alteração de produção ou merge realizado.

## 2026-12-04 — ambientes Vercel

- [x] Confirmadas `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` nos três alvos da Vercel: Development, Preview e Production.
- [x] Development recebeu os mesmos valores públicos já utilizados por Preview; valores não são registrados aqui.
- [ ] Nova implantação Preview do código atual continua bloqueada pela quota diária da API Vercel.


## 2026-12-04 — Krypton Investor integrado à plataforma principal

- [x] PR #17 foi retirado do estado draft, revisado e integrado à branch `main`.
- [x] Commit de merge: `74b9e35ae567fe0def0f5ff476bb765f1302c74f`.
- [x] CI do PR #17 (#813) passou: TypeScript, testes, ESLint, npm audit e build de produção.
- [x] CI do commit de merge (#814) passou nos mesmos gates.
- [x] Navegação principal inclui Krypton Investor e acesso à autenticação; página inicial apresenta acesso ao módulo.
- [x] Rotas `/login` e `/investor` estão no código integrado.
- [x] Projeto Supabase correto preservado: `eckyuuwvwaeanrdmrupa`; migrations 004–012 registradas.
- [x] Supabase Security Advisor sem findings de segurança; 16 avisos de performance são INFO (índices ainda não utilizados), sem ação destrutiva tomada.
- [x] Runtime Errors Vercel consultados na janela de 24h: nenhum erro agregado encontrado.
- [ ] Publicação Production do commit de merge: bloqueada pela quota Vercel `api-deployments-free-per-day` (HTTP 402; retry em 24h). O domínio principal ainda não foi confirmado com o commit de merge.
- [ ] E2E de cadastro, confirmação, login/logout, recuperação e sessão com contas não produtivas.
- [ ] Testes de isolamento RLS A/B com duas contas não produtivas.
- [ ] Teste positivo de backup/restauração, idempotência e rollback em ambiente de teste.
- [ ] Implementar snapshot diário server-side independente do acesso do usuário.
- [ ] Confirmar allowlist de redirects do Supabase Auth.
- [ ] QA visual em navegador real: desktop/mobile, claro/escuro, teclado e WCAG 2.2 AA.

**Status de liberação:** código integrado e CI aprovado; Production pendente por quota Vercel e critérios E2E/QA não comprovados. Não declarar conclusão integral até fechar as pendências.


## 2026-12-04 — snapshot diário server-side

- [x] Implementado endpoint protegido `/api/cron/investor-snapshots`.
- [x] A rotina usa credenciais server-side do Supabase e autenticação por `CRON_SECRET`; segredo criado como variável sensível somente em Production.
- [x] A rotina pagina carteiras/ativos/transações, calcula posições e só registra snapshot se todas as cotações e taxas de câmbio necessárias estiverem disponíveis.
- [x] Upsert idempotente por carteira/data; snapshots incompletos são ignorados.
- [x] Agenda diária configurada em `vercel.json`: 23:55 UTC (20:55 America/Recife).
- [x] CI #823 passou: TypeScript, testes, ESLint, npm audit e build.
- [ ] Integrar esta branch de hardening à `main` após revisão.
- [ ] Publicar novo Production deployment; quota diária da Vercel ainda bloqueia.
- [ ] Validar endpoint autenticado, primeira execução e resultado real do Cron após a publicação.
