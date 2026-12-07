# Krypton Quant — metodologia quantitativa

## Objetivo e limites

O Krypton Quant calcula indicadores técnicos e medidas de risco a partir de séries históricas diárias observadas. Os resultados são descritivos ou cenários estatísticos condicionais; não são recomendações, metas de preço, previsões garantidas nem avaliação de adequação ao investidor.

A plataforma não publica uma nota global automática enquanto não houver cobertura fundamentalista, valuation, expectativas e benchmarks comparáveis e auditáveis. O campo `dataScore` permanece nulo intencionalmente.

## Procedência e preparação da série

- Cada execução consulta o histórico diário do provedor para o símbolo solicitado e registra fonte, URL, moeda e data da última observação.
- Para ativos brasileiros, a brapi.dev é a primeira fonte; Yahoo Finance Chart é uma alternativa pública não oficial quando a fonte primária falha ou não fornece amostra suficiente.
- Para ativos globais, a série é obtida do Yahoo Finance Chart.
- A série é normalizada, ordenada cronologicamente e limitada a preços positivos e datas ISO válidas. Observações duplicadas são descartadas; lacunas de negociação não são preenchidas nem sintetizadas.
- A série inteira usa fechamento ajustado quando todas as observações válidas possuem esse campo. Se o ajuste não estiver completo, toda a série usa fechamento bruto. Nunca misturar fechamento ajustado e bruto na mesma amostra.
- A interface informa o número de pregões, janela coberta, moeda de cálculo e se os preços são ajustados ou brutos.
- O Yahoo Finance Chart é um endpoint público não oficial; cobertura, atrasos, correções e disponibilidade podem variar. A brapi.dev depende de disponibilidade, limites e eventual chave de API.

## Conversão cambial histórica

Para ativos cuja moeda nativa não é BRL, a conversão usa a série histórica diária da moeda efetivamente informada pelo provedor do ativo. O último câmbio disponível na própria data ou antes dela pode ser usado apenas se tiver no máximo sete dias corridos. Não se aplica a cotação cambial atual a preços históricos.

A plataforma tenta Yahoo Finance FX e, como alternativa, Frankfurter. Se a janela inteira não puder ser convertida sem taxas ausentes ou vencidas, a análise permanece na moeda nativa do ativo e essa limitação é informada. Câmbio histórico indicativo não é taxa executável.

## Indicadores técnicos

- **SMA 20/50/100/200:** média aritmética dos últimos N fechamentos disponíveis.
- **EMA 12/26:** média exponencial, inicializada pela média simples do primeiro período.
- **RSI 14:** método de suavização de Wilder, com ganhos e perdas médios suavizados.
- **MACD:** EMA 12 menos EMA 26; linha de sinal calculada pela EMA 9 da série MACD.
- **Bandas de Bollinger:** SMA 20 ± duas vezes o desvio-padrão amostral dos últimos 20 fechamentos.
- **Tendência:** regressão linear sobre log-preços. A direção usa a inclinação diária e R² descreve o ajuste da regressão, não a probabilidade de alta.

Indicadores que não possuem observações suficientes são exibidos como indisponíveis; não são extrapolados.

## Risco histórico

Os retornos diários são retornos logarítmicos (r_t=\ln(P_t/P_{t-1})).

- **Volatilidade anualizada:** desvio-padrão amostral dos retornos diários × \(\sqrt{252}\).
- **Máximo drawdown:** maior queda percentual de um pico histórico até o vale subsequente.
- **Sharpe:** média dos retornos logarítmicos / desvio-padrão × \(\sqrt{252}\), com taxa livre de risco assumida igual a zero.
- **Sortino:** média dos retornos / desvio-padrão downside × \(\sqrt{252}\), também sem taxa livre de risco.
- **VaR histórico 95%:** percentil 95 da distribuição de perdas diárias.
- **CVaR histórico 95%:** média das perdas iguais ou superiores ao VaR histórico 95%.

Sharpe e Sortino com taxa livre de risco zero não devem ser comparados diretamente com estudos que utilizem taxa livre de risco positiva. VaR e CVaR são estimativas históricas e dependem da amostra e da frequência.

## Cenários condicionais

Os cenários usam bootstrap histórico com 5.000 trajetórias: em cada passo, um retorno logarítmico é sorteado com reposição da amostra observada. Isso preserva parte da assimetria e dos eventos extremos da amostra, ao contrário de impor uma distribuição normal. Não elimina o risco de mudança de regime nem a dependência temporal.

| Horizonte | Pregões projetados | Mínimo de observações válidas |
|---|---:|---:|
| 1 mês | 21 | 30 |
| 3 meses | 63 | 63 |
| 6 meses | 126 | 126 |
| 1 ano | 252 | 252 |
| 3 anos | 756 | 756 |
| 5 anos | 1.260 | 1.000 |

P5/P25/mediana/P75/P95 são percentis dos preços simulados. A probabilidade de perda é a proporção de trajetórias abaixo do preço inicial. Os requisitos de amostra são salvaguardas de cobertura, não intervalos de confiança.

Mesmo com histórico longo, o bootstrap pressupõe que retornos futuros podem ser aproximados por sorteios da distribuição histórica e que a dependência entre dias não é modelada. Não incorpora eventos futuros, mudanças estruturais, custos, impostos, inflação, dividendos futuros ou restrições de liquidez. Não interpretar percentis como limites máximos ou mínimos possíveis.

## Política de integridade

1. Não substituir preço ausente por zero, preço antigo ou valor sintético.
2. Não combinar provedores diferentes dentro da mesma série histórica.
3. Não converter preços históricos usando câmbio atual.
4. Não exibir cenários de longo prazo com cobertura histórica abaixo dos limites definidos.
5. Informar fonte, moeda, janela, base de preço e limitações relevantes.
6. Se a qualidade ou a cobertura forem insuficientes, retornar estado indisponível em vez de fabricar uma resposta.
7. Revisar esta metodologia e os testes antes de alterar fórmulas ou limiares.


## Krypton Technical Score

A pontuação técnica é independente de avaliação fundamentalista e varia de 0 a 100. É calculada apenas quando existem pelo menos 30 preços válidos e fatores técnicos disponíveis com peso total de pelo menos 30%. Os fatores são:

| Fator | Peso | Regra direcional |
|---|---:|---|
| Último fechamento vs. SMA 20 | 15% | Acima = positivo; abaixo = negativo |
| SMA 20 vs. SMA 50 | 15% | Alinhamento de médias |
| SMA 50 vs. SMA 200 | 20% | Tendência de prazo mais longo |
| Momentum de aproximadamente 6 meses | 20% | Retorno logarítmico limitado a ±20% para normalização |
| RSI 14 | 15% | Normalizado em torno de 50, limitado ao intervalo [-1, 1] |
| MACD vs. linha de sinal | 15% | Histograma positivo ou negativo |

Cada fator direcional é normalizado entre -1 e +1; 0 corresponde a neutro. A pontuação é (50 + 50\times\) a média ponderada dos fatores disponíveis. Quando um fator não pode ser calculado por falta de histórico, seu peso é excluído e os demais são reescalados. A interface informa a cobertura percentual dos pesos originais.

Faixas descritivas: 0–19 muito baixista; 20–39 baixista; 40–59 neutro; 60–79 altista; 80–100 muito altista. Essas faixas são rótulos heurísticos, não probabilidades de retorno nem recomendações.

O Technical Score não deve ser confundido com um Data Score fundamentalista. O Data Score global só poderá ser calculado após integração e validação de demonstrações financeiras, múltiplos e expectativas comparáveis adequadas à classe do instrumento. Não se deve fabricar fundamentos para ETFs, BDRs, FIIs ou outros ativos quando a fonte não os disponibilizar.
