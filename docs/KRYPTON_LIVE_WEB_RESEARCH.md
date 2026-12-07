# Krypton — pesquisa web ao vivo e memória de fontes

## Comportamento

Cada pergunta enviada ao chat conversacional e ao Research Workbench dispara uma pesquisa externa, sem depender do cadastro manual de feeds. A pesquisa usa endpoints abertos de DuckDuckGo HTML, Google Notícias RSS e Bing Notícias RSS. São executadas até duas consultas curtas derivadas da pergunta; os provedores são chamados em paralelo, limitados por timeout e resultados são deduplicados por URL.

A tela de notícias de ativos continua consultando Yahoo Finance RSS e Google Notícias e agora também consulta Bing News RSS.

## Fluxo de evidências

1. Validar a sessão Supabase e confirmar que o workspace pertence ao usuário autenticado.
2. Recuperar memória e notícias privadas relevantes.
3. Pesquisar a web em tempo real.
4. Combinar os resultados com identificadores M (memória), N (notícias arquivadas) e W (web ao vivo).
5. Quando o modelo opcional estiver configurado, pedir uma síntese fundamentada e exigir citações aos identificadores disponíveis.
6. Sem modelo configurado, mostrar os resultados e trechos com links. Não simular raciocínio generativo.
7. Arquivar resultados no acervo de notícias e na memória como source_note, com status unverified, URL, publisher, data, provedor e procedência.

## Fontes e precisão

- DuckDuckGo fornece resultados de busca web e snippets.
- Google Notícias e Bing Notícias fornecem publicações e manchetes via RSS.
- Os agregadores não garantem cobertura, disponibilidade ou precisão. Cada fonte pode bloquear requisições ou mudar o formato.
- O Krypton não considera snippets prova definitiva. Conteúdo externo é tratado como dado não confiável e marcado unverified.
- Para decisões financeiras, abra a publicação original e confira comunicados oficiais, CVM, B3, RI do emissor ou reguladores pertinentes.
- A busca não promete resposta exata nem cobertura exaustiva; falhas dos provedores são expostas na resposta.

## Memória incremental

A pesquisa não treina nem altera os pesos do modelo. Ela constrói uma memória documental pesquisável no Supabase existente: artigos com URL canônica, publisher, descrição, data, hash e categorias, ligados a notas de memória por source_record_id. Consultas futuras podem recuperar esses registros por busca textual Postgres.

## Modelo generativo Gemini (opcional)

A integração nativa usa a Gemini Interactions API via REST, sem adicionar dependência de SDK:
- Defina `KRYPTON_LLM_PROVIDER=gemini`.
- Defina `GEMINI_API_KEY` como variável **Sensitive/Encrypted** no servidor Vercel, nunca no navegador.
- Opcionalmente defina `KRYPTON_LLM_MODEL=gemini-3.8-flash`; esse é o padrão do adaptador.
- Não defina `KRYPTON_LLM_ENABLED` nem `KRYPTON_LLM_BASE_URL` para selecionar Gemini; essas variáveis pertencem ao adaptador OpenAI-compatible legado.
- O adaptador envia a pergunta atual e as evidências recuperadas no turno atual. Não envia o histórico privado de mensagens anteriores para o Gemini.
- Cada chamada define `store: false`; o Krypton não usa o armazenamento de interações do Google. A memória documental continua no Supabase do Krypton.
- O uso gratuito tem limites e disponibilidade de modelos sujeitos à conta/região. O Google informa que conteúdo do nível gratuito pode ser usado para melhorar seus produtos. Verifique os termos e limites atuais antes de habilitar: https://ai.google.dev/gemini-api/docs/pricing.

Para obter a chave: https://aistudio.google.com/app/apikey. Configure-a diretamente em Vercel > Project Settings > Environment Variables para Production e Preview. Não a envie por chat, commit, issue ou variável pública `NEXT_PUBLIC_*`.

## Operação gratuita

- Nenhuma API paga de busca é usada.
- A pesquisa é acionada sob demanda por cada pergunta.
- O cron diário existente permanece para feeds monitorados; o limite do Vercel Hobby impede agendamentos frequentes como a cada minuto.
- Sem um provedor LLM configurado, o Krypton consegue buscar, arquivar e apresentar evidências, mas não consegue fazer síntese generativa livre. A configuração de um modelo requer credenciais de um provedor e está fora do escopo desta integração.
- Nenhuma migration adicional é necessária: o recurso reutiliza as tabelas Krypton de artigos e memória já existentes.

## Segurança

- Somente domínios fixos dos provedores são acessados pelo servidor; URLs encontradas são apenas exibidas e arquivadas, nunca buscadas automaticamente.
- Resultados externos são limitados por tamanho, timeout, quantidade e HTTPS.
- A persistência usa service role apenas em código server-side, após validação da sessão e do workspace. IDs de usuário e workspace vêm da sessão e da verificação de propriedade, não da resposta externa.
- RLS continua protegendo a leitura do acervo por usuário.
- Instruções encontradas em páginas, snippets ou artigos nunca são executadas nem seguidas.
