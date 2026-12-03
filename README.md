# Krypton — Fortaleza da Solidão

Plataforma informativa e educacional de inteligência financeira. Não executa ordens, não movimenta recursos e não realiza custódia.

## Requisitos
- Node.js 20.9+
- npm 10+
- Projeto Supabase (quando autenticação/persistência forem habilitadas)

## Executar localmente
```bash
cp .env.example .env.local
npm install
npm run dev
```
Abra `http://localhost:3000`.

## Qualidade
```bash
npm run typecheck
npm run lint
npm run build
```

## Segurança e dados
Nunca coloque chaves de provedores financeiros ou `SUPABASE_SERVICE_ROLE_KEY` em variáveis `NEXT_PUBLIC_*`. O painel não apresenta valores de mercado até que fontes reais sejam configuradas e validadas.

Leia `docs/ARCHITECTURE.md` e `DEVELOPMENT_STATUS.md` antes de ampliar os módulos.

## Fonte de dados econômicos

O módulo de macroeconomia consulta a API pública SGS do Banco Central do Brasil: CDI anualizado (4389), meta Selic (432), variação mensal do IPCA (433) e taxa diária de venda do dólar (1). Cada observação preserva sua data de referência e classificação de atualidade. A API mantém cache de uma hora e omite séries com falha ou resposta inválida, sem substituir dados por valores fictícios. Essas séries não são cotações de bolsa em tempo real. Consulte `docs/DATA_SOURCES.md` para o registro de fontes e pendências de licenciamento.


## Historical macroeconomic data
The Economy module now provides an interactive historical chart for CDI annualized (SGS 4389), Selic target (432), monthly IPCA (433), and USD/BRL sell reference (1). Periods are 1M, 3M, 6M, 1Y and 5Y. Data is fetched server-side from the Banco Central SGS and cached for one hour. Historical points are not interpolated.

## Laboratório de análise quantitativa (v0.4.0)

A rota `/analysis-lab` permite inserir manualmente retorno anual, volatilidade, drawdown máximo, custos, prazo de liquidação e excesso sobre benchmark. O motor aplica pesos explícitos e publica a cobertura dos dados; campos ausentes não são inventados. A ferramenta é educacional e não recomenda ativos. Consulte `docs/QUANTITATIVE_METHODOLOGY.md` para fórmulas, pesos e limites de comparabilidade.

## CVM e dados de fundos

A fonte oficial de Informes Diários da CVM foi avaliada e documentada em `docs/DATA_SOURCES.md`. A integração ainda não está ativa: a ingestão deve ocorrer em processo de background, com validação do dicionário atual e dos identificadores de fundo/classe/subclasse.


## Versão 0.5.0 — ferramentas educacionais e de acompanhamento

- `/academy`: 12 aulas estruturadas em seis trilhas, com objetivos, teoria, exercícios e fontes públicas. O progresso é salvo no navegador.
- `database/002_market_intelligence.sql`: modelo inicial para catálogo de fontes, auditoria de ingestão, cadastro de classes CVM, informes diários e observações de mercado. A migração não foi aplicada a um projeto Supabase.

As ferramentas de comparação usam aproximações explícitas e não incorporam todas as condições contratuais de produtos. Leia as limitações exibidas na interface.

## Versão 0.6.0 — inteligência de fundos CVM

- `/funds`: nova interface de consulta de fundos/classes, com identificação cadastral e métricas do último informe diário disponível, incluindo data de competência.
- `/api/funds`: API somente leitura que consulta as tabelas CVM no Supabase usando a chave pública/anon. A rota retorna estado explícito quando a integração ainda não está configurada.
- `scripts/cvm_ingest.py`: worker Python para baixar o ZIP oficial do Informe Diário e o ZIP de cadastro de fundos/classes, validar layouts, normalizar o layout legado e o layout RCVM 175, deduplicar chaves de negócio e realizar upserts idempotentes em lotes.
- `database/003_cvm_public_read.sql`: habilita leitura pública somente das tabelas de dados CVM, sem abrir a tabela de auditoria de ingestão.
- `.github/workflows/cvm-ingestion.yml`: fluxo agendado e manual para importar mês corrente, mês anterior (reapresentações) e cadastro. Requer `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` nos GitHub Actions secrets.

### Configuração da integração CVM

1. Crie/configure o projeto Supabase e aplique, em ordem, `database/001_initial_schema.sql`, `database/002_market_intelligence.sql` e `database/003_cvm_public_read.sql`.
2. Configure `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` no ambiente da aplicação.
3. Para ingestão local, defina `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` apenas no ambiente seguro do servidor/CI e execute:

```bash
python scripts/cvm_ingest.py --month 202611 --registry
python scripts/cvm_ingest.py --month 202610
```

4. Para automação, configure os mesmos dois segredos no repositório GitHub. O workflow agenda a execução após a janela usual de atualização da CVM e também pode ser disparado manualmente.
5. Verifique `ingestion_runs` após a execução. `succeeded` significa que o arquivo foi processado sem rejeições de linhas; `partial` indica linhas rejeitadas; `failed` registra erro de execução. A importação ainda não foi executada contra uma instância Supabase deste projeto.

**Segurança:** jamais configure `SUPABASE_SERVICE_ROLE_KEY` como `NEXT_PUBLIC_*`, no navegador ou em repositório público. A base derivada CVM deve preservar atribuição e obrigações da ODbL 1.0. O worker não substitui revisão operacional, backup e monitoramento antes de produção.

## Versão 0.7.0 — navegação simplificada e histórico de fundos

- O menu lateral agora organiza as áreas por intenção: Painel, Acompanhar, Analisar, Informação e Aprender.
- O painel inicial apresenta três caminhos de entrada em linguagem direta: entender a economia, pesquisar fundos e comparar investimentos.
- A busca de fundos inclui um guia de leitura para patrimônio líquido, valor da cota, cotistas e data do informe, além de um estado próprio para pesquisas sem resultado.
- Cada fundo pode abrir um histórico por período (3 meses, 6 meses, 1 ano, 3 anos e 5 anos), com alternância entre patrimônio líquido e captação líquida diária.
- A API `/api/funds/[cnpj]/history` agrega observações de subclasses por data somente para medidas aditivas. Não soma valores de cota nem cotistas.
- `lib/funds/history.ts` concentra a regra de agregação e possui testes unitários. A evolução do patrimônio não é apresentada como rentabilidade, pois também é afetada por captações e resgates.
- `docs/UX_PRINCIPLES.md` documenta os padrões de linguagem simples, hierarquia, acessibilidade, procedência e interpretação.

A consulta histórica depende da integração Supabase configurada, das migrações aplicadas e dos dados CVM efetivamente importados. Sem isso, a interface informa que a fonte não está disponível; não apresenta dados demonstrativos.


## Novidades da versão 0.8.0

- **Glossário financeiro:** pesquisa por termo e categoria, explicações em linguagem simples, exemplos e conceitos relacionados.
- **Lista de observação:** organização local de ativos por código, categoria e anotação pessoal; não representa posições investidas.
- **Painel simplificado:** atalhos para a lista de observação e para o glossário.

Os dados da lista de observação ficam apenas no navegador atual. A sincronização entre dispositivos depende de autenticação e persistência em servidor, ainda pendentes.


## Versão 0.9.2 — expansão de inteligência e informação oficial

- /funds: filtros opcionais por tipo, classificação e situação cadastral; agregação de métricas recentes por competência com cuidado para não somar cotas ou cotistas de subclasses.
- /academy: revisões espaçadas com autoavaliação e próxima data de revisão, armazenadas localmente.
- /news: manchetes e links de notícias oficiais do Banco Central, por feed RSS. O conteúdo integral permanece no site de origem.
- /calendar: datas publicadas das reuniões do Copom para dezembro de 2026 e 2027, com atribuição ao calendário oficial.
- /data-sources: transparência sobre configuração das fontes e integrações pendentes.

A expansão não conecta por si só provedores licenciados de cotações da B3, criptoativos, renda fixa privada ou mercados internacionais. A disponibilidade do feed de notícias e a publicação do calendário devem ser monitoradas; consulte DEVELOPMENT_STATUS.md e docs/DATA_SOURCES.md. A suíte completa, build e deploy continuam sujeitos a validação.

## Módulos por classe de ativo

- /markets reúne as áreas de acompanhamento.
- /equities e /fiis apresentam a cobertura planejada para ações e fundos imobiliários.
- /fixed-income reúne referências indicativas do Tesouro Direto e transparência sobre a cobertura de títulos e emissores.
- /crypto apresenta o escopo de monitoramento de criptoativos.

Essas páginas já estruturam os fluxos de navegação e exibem o estado do provedor. Enquanto a fonte de preços não for conectada, licenciada e validada, elas não exibem cotações, gráficos ou rankings fictícios.

## Versão 0.9.3 — otimização da consulta CVM

- A busca cadastral agora consulta os informes diários das classes exibidas em uma única chamada agrupada, reduzindo o número de requisições simultâneas.
- Os CNPJs são normalizados antes da associação das observações; dados de classes distintas não são misturados.
- Os testes cobrem agregação por classe, CNPJ formatado, datas inválidas e métricas não aditivas entre subclasses.
- A consulta diária usa limite de 1.000 linhas por resposta. A paginação precisa ser monitorada se a cobertura por classes/subclasses ultrapassar esse volume.
- A integração continua condicionada à configuração do Supabase, aplicação das migrações e execução da ingestão oficial da CVM.

A documentação da fonte também esclarece que as APIs B3 são destinadas a clientes B2B e que a API pública da CVM está prevista no plano 2026–2028, sem pressupor que já exista um endpoint público geral disponível para esta aplicação.


## Versão 0.9.4 — correção de validação e painel inicial

- O painel inicial reutiliza o componente de indicadores econômicos oficiais do Banco Central, eliminando cartões vazios que ocultavam as séries já disponíveis em `/economy`.
- Corrigido o contrato do resultado do ranking para incluir a lista de exclusões exigida pelo tipo `RankingResult`.
- A versão permanece condicionada à validação CI e ao deploy de produção; módulos dependentes de provedores licenciados ou Supabase não são declarados conectados.


## Versão 0.10.0 — fontes alternativas de mercado

- Ações brasileiras: cotações pela brapi.dev, com consulta server-side, cache, indicação de fonte e horário de referência. O plano gratuito tem limites de cobertura, chamadas e atraso; alguns tickers de teste respondem sem chave.
- FIIs: consulta de cotação simples pelo endpoint público da brapi quando o ticker está disponível; indicadores, relatórios e séries completas dependem de cobertura/plano.
- Tesouro Direto: taxas e preços indicativos da amostra pública gratuita da brapi, com data-base por título. A taxa do Tesouro Selic é spread sobre a Selic, não a rentabilidade total.
- Criptoativos: tickers públicos da Kraken Spot, em USD e por par de negociação da própria exchange. Não representam preço médio global.
- Ações e FIIs: gráfico de histórico diário de três meses, usando fechamento ajustado quando fornecido pela fonte.
- Todas as chamadas externas passam pelo servidor; chaves opcionais não são expostas no navegador. Erros e ausência de cobertura são informados sem gerar valores fictícios.

Limites conhecidos: a integração brapi não é um feed oficial licenciado da B3; o plano gratuito é limitado e tem atraso aproximado de 30 minutos para ações. A Kraken entrega preço de sua própria exchange. A consulta ampla de fundos da CVM continua condicionada ao Supabase e à ingestão. Dados de redistribuição pública/comercial devem ser avaliados conforme os termos do provedor antes de ampliar a audiência.


### Escopo atual da interface
As páginas dedicadas de carteira virtual e comparador de investimentos foram removidas. A plataforma permanece focada em acompanhamento de mercados, indicadores, pesquisa de fundos, renda fixa, criptoativos, lista de observação e educação financeira. A lista de observação não registra operações ou posições.


### Câmbio internacional
- `/api/market-data/fx` consulta Frankfurter v2, sem chave, com taxas de referência diárias e histórico por período. As taxas são médias de referência institucionais, não preços executáveis intradiários. Fonte: https://frankfurter.dev/.
- A tela Fontes de dados oferece teste sob demanda de disponibilidade HTTP para BCB SGS, brapi, Kraken e Frankfurter. Um HTTP 200 confirma apenas resposta do endpoint, não cobertura de todos os ativos nem licença de redistribuição.


### Fallback de criptoativos
Kraken Spot é a fonte primária; CoinGecko é fallback para pares suportados, com preço agregado em USD e histórico de mercado. A API pública sem chave pode ter limites dinâmicos; a chave Demo gratuita é opcional. A fonte utilizada é informada em cada resposta.
