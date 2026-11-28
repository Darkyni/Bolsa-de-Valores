# Contrato comum de dados de mercado

Todos os módulos de mercado devem consumir o contrato de `lib/market-data/contract.ts`. O objetivo é impedir que uma cotação perca sua procedência ao passar do adaptador do provedor para a API e para a interface.

## Regras obrigatórias

- Cada observação identifica símbolo, nome, classe de ativo, moeda ISO 4217 e preço.
- `asOf` representa quando o dado se refere; `retrievedAt` representa quando a plataforma o consultou. Ambos exigem timestamp ISO-8601 com fuso explícito.
- Dados atrasados exigem `delayedMinutes` conhecido. Não rotular um dado como tempo real apenas porque a consulta HTTP acabou de responder.
- Toda observação carrega fonte, URL, situação de licenciamento e qualidade.
- Valores ausentes são representados por `kind: unavailable`, com motivo explícito; nunca usar zero, preço anterior ou fixture como se fosse cotação atual.
- Payloads externos devem ser validados com `validateMarketDataResult` antes de serem publicados.
- `pending_review`, `restricted` ou `unknown` não autorizam redistribuição pública. O adaptador pode armazenar internamente apenas quando os termos permitirem, mas a API pública deve respeitar a licença.

## Classes de ativos suportadas

Ações, FIIs, fundos, renda fixa, criptoativos, ETFs, índices, câmbio, commodities e benchmarks usam o mesmo envelope de procedência, mantendo métricas específicas de cada classe em esquemas próprios.

## Estados de disponibilidade

- `realtime`: tempo real confirmado pelo contrato do provedor.
- `delayed`: atraso declarado e quantificado.
- `close`: fechamento de sessão, com data/hora de referência.
- `indicative`: taxa ou preço indicativo, não executável.
- `historical`: observação histórica.
- `unavailable`: sem observação utilizável; motivo obrigatório.

Este contrato é uma fundação técnica, não significa que qualquer feed esteja conectado. Cada provedor precisa de avaliação de cobertura, licença, latência, limites, continuidade e testes de integração antes de aparecer como fonte operacional.
