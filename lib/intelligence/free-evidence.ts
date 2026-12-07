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
  const liveResults = evidence.filter((item) => item.type === 'live_web');
  if (!evidence.length) return [
    'Pesquisa em tempo real realizada no modo gratuito.',
    'Não encontrei resultados utilizáveis nas fontes abertas consultadas nem registros correspondentes na memória privada. Isso não comprova que a informação não exista.',
    'Não vou inventar uma resposta. Tente reformular a busca com o nome da empresa, ticker, instituição ou acontecimento.',
  ].join('\n\n');

  const sections = evidence.slice(0, 8).map((item) => {
    const id = String(item.id || 'E');
    const title = String(item.title || 'Fonte sem título');
    const excerpt = String(item.excerpt || '').trim().slice(0, 900);
    const publisher = item.publisher ? ' — ' + String(item.publisher) : '';
    const url = typeof item.url === 'string' && /^https:\/\//i.test(item.url) ? '\nLink: ' + item.url : '';
    const origin = item.type === 'live_web' ? 'Pesquisa web ao vivo' : 'Acervo privado';
    const verification = item.verification ? 'Status: ' + String(item.verification) + '.' : 'Status de verificação não informado.';
    return '[' + id + '] ' + title + publisher + '\nOrigem: ' + origin + '. ' + verification + '\n' + (excerpt || 'Não há trecho textual disponível.') + url;
  });

  return [
    liveResults.length
      ? 'Pesquisa web ao vivo concluída. Esta resposta foi montada a partir de resultados e trechos recuperados, sem um modelo de linguagem generativo. Os resultados externos ainda não foram verificados independentemente.'
      : 'Modo gratuito de evidências — esta resposta não foi gerada por um modelo de linguagem.',
    'Pergunta recebida: “' + message.slice(0, 500) + '”',
    liveResults.length
      ? 'Encontrei ' + liveResults.length + ' resultado(s) na pesquisa externa, além de registros do seu acervo. Abra os links originais e confira a publicação antes de tomar decisões:'
      : 'Encontrei os seguintes registros no seu acervo. Leia-os como evidências, não como uma conclusão automática:',
    ...sections,
    liveResults.length
      ? 'Limite: sem um provedor de modelo generativo, o Krypton ainda não consegue produzir uma síntese analítica livre. A pesquisa externa traz resultados e trechos; os links e alegações devem ser verificados na fonte original.'
      : 'Limite: a resposta consulta apenas registros da memória privada; não há síntese generativa nesta execução.',
  ].join('\n\n');
}
