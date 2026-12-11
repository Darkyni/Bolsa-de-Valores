# Krypton Multi-Asset Research — versão 1.0

## Escopo de cobertura

- Ações globais: fundamentos extraídos de demonstrações SEC XBRL para o universo de emissores mapeados no endpoint global. O score de ações existente é reutilizado; não é comparável sem ajuste entre bancos, seguradoras, REITs, utilities e empresas industriais.
- FIIs: modelo específico já definido em `fundamental-score.ts`. Indicadores que não chegam da fonte permanecem ausentes e reduzem a cobertura; não são estimados por aproximação.
- Criptoativos: modelo próprio em `crypto-score.ts`, separado de empresas e FIIs. Considera liquidez relativa, oferta circulante, diluição FDV/market cap, crescimento de endereços/transações, atividade de desenvolvimento, volatilidade, drawdown e incidentes de segurança.
- Análise técnica: histórico de preços, indicadores, risco e bootstrap já existente pode ser aplicado a séries globais e brasileiras; a extensão para cripto usa símbolos Yahoo Finance mapeados.

## Score cripto 1.0

Pesos: liquidez relativa (15), oferta circulante (15), diluição FDV/market cap (15), endereços ativos (15), transações (10), desenvolvimento (10), volatilidade (10), drawdown (5), incidentes de segurança (5). Exige ao menos cinco fatores e 60% de cobertura. A razão volume/market cap e FDV/market cap só é calculada quando o market cap é positivo. A pontuação é heurística, sensível à qualidade e comparabilidade das fontes; não representa valor justo nem probabilidade de valorização.

Dados on-chain devem ser comparáveis por protocolo e janela temporal. Endereços ativos podem incluir bots, carteiras de exchanges e atividade Sybil; commits não equivalem a releases ou adoção; concentração de holders depende de classificação de carteiras. O score não deve ser exibido como completo se esses fatores não tiverem fonte verificável.

## Visões otimistas e negativas

`market-outlook.ts` calcula o equilíbrio de evidências fornecidas por uma ingestão de notícias/estudos. Exige três itens recentes (até 180 dias), dois publicadores, URL HTTPS, data e classificação bullish/bearish/neutral. Fatos, opiniões e previsões recebem pesos distintos; evidências antigas perdem peso. O resultado mede a composição do conjunto fornecido, não probabilidade de retorno, recomendação ou consenso integral do mercado. O motor não verifica automaticamente a veracidade do conteúdo; o sistema deve manter links e atribuição.

## Integridade e publicação

Não existe precisão extrema garantida em mercados. Cada métrica deve expor fonte, URL, período, moeda, atualização e cobertura. Dados ausentes não recebem zero nem média artificial. Previsões e opiniões devem permanecer rotuladas como tais. Scores heurísticos não devem ser promovidos como recomendações.
