# Data source register

## Banco Central do Brasil — SGS (connected)

| Indicator | Provider | Series | Unit | Frequency | Interpretation |
|---|---|---:|---|---|---|
| CDI annualized | Banco Central do Brasil SGS (series supplied by B3) | 4389 | % p.a., base 252 | Business day | Annualized DI/CDI reference rate. |
| Selic target | Banco Central do Brasil SGS | 432 | % p.a. | On policy changes / publication cadence | Target rate defined by the monetary policy committee. |
| IPCA | Banco Central do Brasil SGS | 433 | % per month | Monthly | Monthly variation of the official consumer inflation index. |
| USD selling exchange rate | Banco Central do Brasil SGS | 1 | BRL per USD | Daily | Official statistical exchange-rate series; not a guaranteed retail execution price. |

Base API pattern: `https://api.bcb.gov.br/dados/serie/bcdata.sgs.{code}/dados`.

The adapter requests bounded date windows, validates numeric values and dates, rejects future-dated observations, and retains the source reference date. The interface distinguishes reference date from retrieval time. These are statistical reference series, not exchange-traded live quotes.

## CVM — fund daily reports and registry (worker implemented; deployment pending)

Official datasets:
- Daily fund reports: https://dados.cvm.gov.br/dataset/fi-doc-inf_diario
- Fund, class and subclass registry: https://dados.cvm.gov.br/dataset/fi-cad

The CVM daily report contains portfolio value, net asset value, quota value, daily subscriptions, redemptions and investor count. The official portal says the current and previous month resources are refreshed daily Monday–Saturday around 08:00 (subject to delays and administrator submissions), and older months in the rolling 12-month window are refreshed weekly. The portal also provides historical archives. The dataset page identifies ODbL 1.0 as its license. Attribution and share-alike obligations must be preserved in derived public datasets.

Current resource patterns verified against the official CVM portal:
- Daily report: `https://dados.cvm.gov.br/dados/FI/DOC/INF_DIARIO/DADOS/inf_diario_fi_AAAAMM.zip`
- Current registry archive: `https://dados.cvm.gov.br/dados/FI/CAD/DADOS/registro_fundo_classe.zip`

The ingestion worker supports the current class schema (`CNPJ_FUNDO_CLASSE`, `TP_FUNDO_CLASSE`, `ID_SUBCLASSE`) and legacy daily-report fields (`CNPJ_FUNDO`, `TP_FUNDO`). It preserves the class CNPJ and subclass identifier, validates the daily report header, streams CSV rows from ZIP archives, normalizes numeric/date fields, deduplicates business keys within each write batch and upserts idempotently. The registry worker joins `registro_classe.csv` to `registro_fundo.csv` through `ID_Registro_Fundo` to add fund-level administrator/manager metadata.

Operational caveats:
- CVM data is self-reported by fund administrators and may be delayed or subsequently re-presented.
- A negative/zero quota value can occur in source data; do not calculate returns without a separate quality filter.
- `VL_TOTAL` (total portfolio value) is not interchangeable with `VL_PATRIM_LIQ` (net asset value).
- Summing all fund NAVs can double-count assets when funds invest in other funds (FIC structures).
- Class and subclass identity must not be conflated with the legal fund identity.
- The monthly ZIP may be large; the worker streams decompressed CSV rows and sends bounded batches.
- The ingestion worker, migrations and API are implemented but have not yet been run against a configured Supabase project. No CVM observations should be described as live/available until that deployment and ingestion succeed.

## B3 market-data licensing gate

B3's Market Data policy distinguishes internal use, distribution, delayed data and real-time data. Real-time or delayed data redistribution requires the applicable prior license/contract; the FAQ notes end-of-day and historical data from D-1 can be distributed without charge under the described conditions. This is not blanket permission for all B3-derived datasets or third-party sources. Review current terms before any public production feed.

The B3 for Developers portal currently states that its APIs are intended for B2B customers and are not offered as direct access for individuals. Some investor-area integrations also require contracting and investor authorization. This platform must therefore not assume that a public developer portal means unrestricted quote access or redistribution rights. A provider contract, product scope and public-display license must be confirmed before enabling the equities/FIIs feed.

Reference pages:
- https://developers.b3.com.br/
- https://developers.b3.com.br/apis
- https://www.b3.com.br/pt_br/produtos-e-servicos/central-depositaria/canal-com-investidores/integracoes-da-area-do-investidor-apis/

## CVM — open-data roadmap 2026–2028

The CVM's published Open Data Plan 2026–2028 reports 54 open datasets and plans to develop a public API, initially migrating at least one dataset. The plan describes staged releases through June 2028; it is a roadmap, not evidence that a general-purpose public API is already available to this application. Until a documented production endpoint and terms are published, the platform continues to use the official downloadable datasets and its controlled ingestion worker.

References:
- https://www.gov.br/cvm/pt-br/assuntos/noticias/2026/cvm-publica-plano-de-dados-abertos-2026-2028
- https://dados.cvm.gov.br/

## Banco Central do Brasil — notícias oficiais e agenda Copom

- Notícias: rota /api/news consulta o feed de notícias do Banco Central em https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias?ano=AAAA, com cache de 10 minutos. O parser aceita RSS/Atom, limita o tamanho do documento, deduplica links e só publica URLs HTTPS do domínio bcb.gov.br. O título/resumo é exibido com link para o conteúdo no site do BC; o feed deve ser monitorado quanto a mudanças de formato. O Banco Central informa que oferece feeds RSS para notícias, indicadores e publicações: https://www.bcb.gov.br/en/about/rssen.
- Calendário: /calendar contém as datas de reuniões do Copom publicadas para dezembro de 2026 e 2027. Fonte geral: https://www.bcb.gov.br/acessoinformacao/calendariobc. Calendário de 2027: Comunicado BCB 45.452, publicado em 23/06/2026. As datas são referências oficiais sujeitas a alteração; nenhum horário é inventado.
- Limitação: não é um calendário econômico completo. IBGE, Tesouro, CVM, divulgações corporativas e eventos internacionais ainda não estão agregados.

## Not yet connected

- B3 equities, indices, FIIs, ETFs and listed derivatives.
- Treasury and private fixed-income offers/indicative prices.
- US and other international exchange quotes.
- Crypto exchange/aggregator market data.
- Commodities, yield curves and options data.
- News and macroeconomic calendar feeds.

Every source requires review of coverage, latency, historical depth, symbol mapping, corporate actions, rate limits, uptime, redistribution and total cost.


## Tesouro Nacional — Tesouro Direto (CSV oficial via catálogo CKAN)

- Catálogo oficial: https://www.tesourotransparente.gov.br/ckan/api/3/action/package_show?id=taxas-dos-titulos-ofertados-pelo-tesouro-direto
- Página de referência: https://www.tesourotransparente.gov.br/temas/divida-publica-federal/tesouro-direto
- A integração resolve o recurso CSV ativo pelo catálogo CKAN em vez de depender exclusivamente de um identificador de arquivo fixo. Isso reduz falhas HTTP 404 quando o Tesouro substitui o recurso diário e seu identificador.
- O download é validado por status HTTP, tipo de conteúdo e cabeçalhos esperados. Se o catálogo ou o arquivo falhar, a API retorna indisponibilidade com diagnóstico; não apresenta cotações inventadas.
- Os dados são taxas e preços da manhã, não cotações intradiárias. A data-base do arquivo é exibida separadamente da hora em que a plataforma consultou o provedor.
- Fonte declara atualização diária e licença ODbL; preservar atribuição: Tesouro Nacional / Tesouro Transparente.
