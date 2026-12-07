export type FreeEvidenceItem = {
  id?: unknown;
  title?: unknown;
  publisher?: unknown;
  verification?: unknown;
  excerpt?: unknown;
  url?: unknown;
  type?: unknown;
};

export function buildFreeEvidenceAnswer(message: string, evidence: readonly FreeEvidenceItem[]): string {
  if (!evidence.length) return [
    'Estou operando no modo gratuito de consulta ao acervo.',
    'Não encontrei notícias ou registros arquivados que correspondam à sua pergunta. Isso não significa que a informação não exista; significa apenas que ela não está disponível no acervo pesquisável neste momento.',
    'Para uma resposta fundamentada, adicione fontes/notícias ao espaço de inteligência ou consulte os links oficiais da instituição mencionada.',
    'Não consultei a internet em tempo real e não vou inventar uma resposta.',
  ].join('\n\n');

  const sections = evidence.slice(0, 8).map((item) => {
    const id = String(item.id || 'E');
    const title = String(item.title || 'Fonte sem título');
    const excerpt = String(item.excerpt || '').trim().slice(0, 900);
    const publisher = item.publisher ? ` — ${String(item.publisher)}` : '';
    const url = typeof item.url === 'string' && /^https:\\/\\//i.test(item.url) ? `\\nLink: ${item.url}` : '';
    const origin = item.type === 'live_web' ? 'Pesquisa web ao vivo' : 'Acervo privado';
    const verification = item.verification
      ? `Status: ${String(item.verification)}.`
      : 'Status de verificação não informado.';
    return `[${id}] ${title}${publisher}\n${verification}\n${excerpt || 'Não há trecho textual disponível.'}`;
  });

  return [
    evidence.some((item) => item.type === 'live_web')
      ? 'Pesquisa web ao vivo concluída — esta resposta foi montada a partir de resultados e trechos recuperados, sem um modelo de linguagem generativo. Os resultados externos ainda não foram verificados independentemente.'
      : 'Modo gratuito de evidências — esta resposta não foi gerada por um modelo de linguagem.',
    `Pergunta recebida: “${message.slice(0, 500)}”`,
    evidence.some((item) => item.type === 'live_web')
      ? 'Encontrei os seguintes resultados na pesquisa externa e no seu acervo. Leia os trechos como pistas documentais, abra os links originais e confira a publicação antes de tomar decisões:'
      : 'Encontrei os seguintes registros no seu acervo. Abaixo estão os trechos recuperados; leia-os como evidências, não como uma conclusão automática:',
    ...sections,
    evidence.some((item) => item.type === 'live_web')
      ? 'Limite: sem um provedor de modelo generativo, o Krypton ainda não consegue produzir uma síntese analítica livre. A pesquisa externa traz resultados e trechos; os links e alegações devem ser verificados na fonte original.'
      : 'Limite: a resposta consulta apenas registros da memória privada; não há síntese generativa nesta execução.',
  ].join('\n\n');
}
