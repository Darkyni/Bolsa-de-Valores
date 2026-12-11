# Fundamental Data Score — versão 1.0

## Princípio

O Data Score fundamentalista é separado do Krypton Technical Score. Ele nunca deve ser preenchido com indicadores técnicos, nem calcular uma nota quando faltarem dados materiais. Toda resposta precisa expor classe do ativo, cobertura, fatores disponíveis/ausentes, fonte e data de competência.

## Fontes oficiais e ingestão

### Companhias abertas brasileiras

A CVM publica os conjuntos DFP (anual) e ITR (trimestral), contendo BPA, BPP, DRE, DFC, DMPL e outras demonstrações. Os conjuntos são atualizados semanalmente e podem incluir reapresentações. A ingestão deve preservar CNPJ, código CVM, ticker quando validado, exercício/período, grupo/consolidado vs individual, conta padronizada, valor, moeda/unidade, data de entrega e URL/arquivo de origem.

Fontes: https://dados.cvm.gov.br/dataset/cia_aberta-doc-dfp e https://dados.cvm.gov.br/dataset/cia_aberta-doc-itr

Não assumir que ticker e CNPJ têm relação 1:1. A resolução deve usar cadastro de emissores e instrumentos, e permitir múltiplos tickers por emissor. Priorizar demonstrações consolidadas quando disponíveis, sem somar linhas de demonstrações individuais e consolidadas.

### Fundos imobiliários

A CVM disponibiliza informes mensais, trimestrais e anuais estruturados de FII. O informe diário de fundos existente no projeto é útil para patrimônio, cota, captação/resgate e cotistas, mas não substitui os informes próprios de FII para vacância, imóveis, obrigações e distribuição.

Fonte: https://dados.cvm.gov.br/dataset?groups=fundos-de-investimento

## Modelos versionados

### Ações (versão 1.0 — heurística de cobertura)

Fatores: crescimento da receita (15%), margem operacional (15%), margem líquida (10%), ROE (15%), dívida/patrimônio (15%), margem de fluxo de caixa livre (15%) e P/L (15%). Os sinais são normalizados por faixas absolutas documentadas no código. A nota exige ao menos quatro fatores e 60% dos pesos disponíveis.

Limitações: faixas absolutas não substituem comparação setorial. Bancos, seguradoras, holdings, utilities e empresas cíclicas exigem modelos específicos; não comparar suas notas como se tivessem o mesmo perfil econômico. O modelo 1.0 é experimental até incorporar benchmarks setoriais e validação histórica.

### FIIs (versão 1.0 — heurística de cobertura)

Fatores: P/VP (20%), DY 12 meses (15%), patrimônio líquido/ativos (15%), dívida/ativos (15%), vacância (15%), cobertura das distribuições (10%) e DY do último mês (10%). Exige ao menos quatro fatores e 60% de cobertura.

Limitações: DY e P/VP isolados não medem sustentabilidade. Segmentos de papel, tijolo, híbridos e FoFs precisam de referências próprias. Dados ausentes de vacância ou cobertura não podem ser inferidos.

### ETFs e BDRs

Não recebem nota direta com métricas de uma empresa. É necessária análise look-through dos ativos subjacentes, concentração, exposição, custos, tracking error, liquidez e moeda. Para BDR de ação única, o emissor subjacente pode receber score próprio se houver mapeamento validado, mas isso não é score do recibo.

### Criptoativos e renda fixa

Exigem modelos separados. Cripto requer métricas de protocolo, uso, segurança, tokenomics e concentração; renda fixa exige risco de crédito, duration, indexador, garantias, liquidez e fluxo contratual. O modelo de ações/FIIs não é aplicável.

## Política de publicação

A versão 1.0 é uma heurística técnica inicial e não deve ser promovida como recomendação, previsão ou ranking universal. Antes de ativar na interface de produção, completar a ingestão CVM DFP/ITR, mapeamento ticker-CNPJ, reconciliação de contas, atualização e reapresentações, e testes com emissores e períodos reais. Se cobertura, identidade ou período forem ambíguos, retornar score nulo com explicação.


## Expansão multiativo em desenvolvimento

A camada de ações globais reutiliza a metodologia de ações apenas quando há demonstrações SEC XBRL disponíveis e o emissor está no mapeamento explícito do endpoint. O universo inicial é limitado aos tickers mapeados no código; não representa cobertura integral de bolsas internacionais. Bancos, seguradoras, REITs e setores regulados exigem calibração própria antes de comparar pontuações.

O endpoint de FIIs anexa o score somente quando a fonte retorna indicadores suficientes. P/VP, DY e patrimônio são convertidos para unidades percentuais esperadas pelo motor; vacância, dívida e cobertura de distribuição permanecem ausentes quando a fonte não os fornece.

Criptoativos têm modelo separado em `crypto-score.ts` e consulta de mercado em `/api/crypto/fundamentals`. A fonte CoinGecko fornece dados de mercado e histórico para liquidez relativa, FDV, oferta circulante, volatilidade e drawdown. Métricas de rede (endereços ativos, transações), segurança, concentração de holders e atividade de desenvolvimento ainda não estão integradas; a cobertura é exibida e o score permanece indisponível se não atingir os limites mínimos.

A análise técnica histórica também pode ser consultada na aba Análise de Dados de criptoativos para um universo inicial de símbolos Yahoo Finance mapeados.

O motor de equilíbrio otimista/negativo em `market-outlook.ts` já possui regra auditável para evidências recentes e linkadas, mas ainda não está conectado ao fluxo de notícias, nem exibido na interface. Até essa integração, não declarar que a plataforma gera consenso ou previsão de mercado automaticamente.
