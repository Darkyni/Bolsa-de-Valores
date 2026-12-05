# Auditoria pública do universo global de investimentos do Nubank

**Data da verificação:** 5 de dezembro de 2026  
**Repositório:** `Darkyni/Bolsa-de-Valores`  
**Escopo:** produtos internacionais e instrumentos negociados no Brasil que oferecem exposição a ativos globais.

## Conclusão executiva

As páginas públicas do Nubank confirmam que sua prateleira de Bolsa de Valores inclui **ações, BDRs e ETFs**. A página institucional explica que BDRs representam ações de empresas negociadas em bolsas estrangeiras, mas são certificados negociados no Brasil. A página pública não fornece uma relação integral, pesquisável e atualizada de todos os tickers disponíveis no aplicativo.

Por isso, **não é possível comprovar publicamente a paridade ticker a ticker com o catálogo do aplicativo Nubank**. O catálogo de Ações Globais do Krypton continua sendo uma curadoria própria e não deve ser rotulado como uma réplica integral do Nubank.

## Evidências oficiais

1. [Nubank — Bolsa de Valores](https://nubank.com.br/nu/investimentos/bolsa-de-valores): confirma ações, BDRs, ETFs e FIIs na prateleira de Bolsa; descreve BDR como recibo que representa ações de empresas negociadas em bolsas de outros países.
2. [Nubank — Investimentos](https://nubank.com.br/nu/investimentos): apresenta a oferta geral de produtos e menciona ETFs, FIIs, ações globais (BDRs) e ações brasileiras.
3. [Nubank Ultravioleta — Investimentos](https://nubank.com.br/ultravioleta/investimentos): menciona ações brasileiras e globais (BDRs), fundos e Nubank Cripto.
4. [Nu — anúncio oficial dos ETFs VTBR11 e VTUS11, 10/11/2026](https://nu.com/pt/sala-de-imprensa/companhia/nu-asset-e-escolhida-pela-fundacao-real-grandeza-para-criar-o-primeiro-etf-de-acoes-globais): confirma dois ETFs da Nu Asset com exposição global. O anúncio, por si só, **não comprova que esses produtos estejam disponíveis para negociação por todos os clientes no aplicativo Nubank**.
5. [B3 — formulário de lançamento do VTUS11](https://fnet.bmfbovespa.com.br/fnet/publico/exibirDocumento?id=1353451): identifica o VTUS11 como ETF listado no Brasil, gerido pela Nu Asset, com referência ao FTSE Global All Cap.

## O que está confirmado e o que não está

| Item | Evidência pública | Tratamento no Krypton |
|---|---|---|
| Ações na prateleira de Bolsa | Confirmado em página institucional | Categoria confirmada; lista de tickers não publicada integralmente |
| BDRs de empresas estrangeiras | Confirmado em página institucional | Categoria confirmada; não equivale a ação estrangeira negociada diretamente no exterior |
| ETFs | Confirmado em página institucional | Categoria confirmada; cada ETF precisa de cadastro e dados próprios |
| VTBR11 e VTUS11 | Lançamento confirmado pela Nu Asset e documentação B3 | Produtos globais da gestora; distribuição no app Nubank não comprovada pela evidência localizada |
| Lista completa de tickers do app | Não localizada em fonte pública oficial | Não declarar paridade integral sem exportação/lista oficial ou evidência do aplicativo |

## Estado do catálogo atual do Krypton

A rota `/api/global-equities` mantém um universo curado próprio, com ações e ETFs de diferentes bolsas. A presença de um ativo nessa lista **não significa** que ele esteja disponível no Nubank. A cobertura fundamentalista via SEC também é parcial e não deve ser presumida para BDRs ou ETFs.

Nesta alteração, a API passa a informar explicitamente:
- tipo de instrumento (classificação básica para a lista existente);
- origem do catálogo Krypton;
- disponibilidade individual no Nubank como não verificada;
- aviso de que BDR/ETF negociado na B3 não equivale à negociação direta da ação no exterior.

## Pendências para atingir a paridade solicitada

1. Obter a lista de ativos efetivamente exibida no aplicativo Nubank (idealmente exportação, relação oficial ou capturas de tela das categorias e resultados de busca).
2. Validar cada ticker, tipo de instrumento, bolsa, moeda e status de negociação em fonte de mercado/B3.
3. Mapear os tickers dos BDRs para o ativo estrangeiro subjacente sem confundir o recibo brasileiro com a ação original.
4. Integrar ETFs com metadados específicos (gestora, índice, taxa, patrimônio, posições e distribuições) apenas quando houver fonte verificável.
5. Testar cotações e histórico ticker a ticker; registrar indisponibilidade quando Yahoo Finance ou outra fonte gratuita não cobrir o instrumento.
6. Só então declarar contagem de ativos confirmados no Nubank e percentual de cobertura.

## Limitações e custos

- Não foi encontrada API pública oficial do Nubank que exponha o catálogo negociável completo.
- Não foi utilizado login, scraping autenticado ou automação de conta do Nubank.
- Não foram adicionados tickers por suposição nem declarados como disponíveis no Nubank.
- Nenhum serviço pago, cartão ou nova infraestrutura foi contratado.
- A cotação Yahoo Finance permanece indicativa e sujeita a cobertura, atraso e termos do provedor.

## Critério de aceite

A paridade integral só poderá ser declarada quando houver uma lista de referência verificável do Nubank e cada item estiver mapeado para o catálogo Krypton com status de cotação e detalhes testados. Até lá, o estado correto é **auditoria pública parcial; catálogo integral do app não verificável publicamente**.


## Expansão técnica após a auditoria

O catálogo do Krypton foi reorganizado para exibir preços em BRL, com preço original e taxa cambial apresentados no detalhe. A lista consulta cotações em lotes de até dez ativos e atualiza a página a cada 60 segundos. O câmbio tenta usar a cotação indicativa intradiária do Yahoo Finance e recorre às taxas de referência do Frankfurter quando o feed não responde. Isso **não garante cotação em tempo real ou preço executável**.

Foram incluídos oito BDRs de ETFs que constam no catálogo público da B3, sem declarar disponibilidade no Nubank:

- BIHA39 — iShares Cybersecurity and Tech ETF (lastro IHAK; paridade 1 BDR para 1/3 de cota).
- BBUG39 — Global X Cybersecurity ETF.
- BAIQ39 — Global X Artificial Intelligence & Technology ETF.
- BARY39 — iShares Future AI & Tech ETF.
- BIET39 — iShares Expanded Tech-Software Sector ETF.
- BCIR39 — First Trust Nasdaq Cybersecurity ETF.
- BGNO39 — Global X Genomics & Biotechnology ETF.
- BGRI39 — First Trust Nasdaq CleanEdge Smart Grid Infrastructure ETF.

Referências de mercado:
- [Banco B3 — programa do BDR de ETF iShares Cybersecurity and Tech ETF](https://finservices.b3.com.br/documents/823983/1006460/Programa_BRBIHABDR005.pdf): ticker do lastro IHAK, ticker brasileiro BIHA39 e paridade 1:3.
- [B3 — cotação de ETFs e BDRs de ETFs](https://borainvestir.b3.com.br/cotacoes/etfs/): catálogo público que inclui os códigos acima.

A interface de detalhe agora abre em painel flutuante e reúne cotação em reais, histórico, inteligência, notícias, dividendos e dados financeiros aplicáveis. Para ETFs, a análise não tenta apresentar indicadores empresariais como se fossem dados do fundo; AUM, taxa, composição e distribuições específicas continuam pendentes de fonte confiável por instrumento.

**Importante:** a taxa atual de câmbio é aplicada para apresentar a série histórica em reais; isso não reconstrói o câmbio histórico de cada pregão. O gráfico não deve ser interpretado como retorno total em BRL. O preço de negociação original continua preservado para o lançamento de operações no Krypton Investor.
