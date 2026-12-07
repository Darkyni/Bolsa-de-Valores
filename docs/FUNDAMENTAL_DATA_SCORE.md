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
