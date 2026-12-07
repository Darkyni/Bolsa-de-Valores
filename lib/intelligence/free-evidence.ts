export type FreeEvidenceItem = {
  id?: unknown;
  title?: unknown;
  publisher?: unknown;
  verification?: unknown;
  excerpt?: unknown;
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
    const verification = item.verification
      ? `Status: ${String(item.verification)}.`
      : 'Status de verificação não informado.';
    return `[${id}] ${title}${publisher}\n${verification}\n${excerpt || 'Não há trecho textual disponível.'}`;
  });

  return [
    'Pesquisa pública gratuita — resultados recuperados na internet e contexto privado, sem modelo generativo conectado.',
    `Pergunta recebida: “${message.slice(0, 500)}”`,
    'Encontrei os seguintes resultados. Os resultados da web são pistas de pesquisa e não foram verificados independentemente; leia os trechos como evidências, não como uma conclusão automática:',
    ...sections,
    'Limite: o modo gratuito recupera resultados públicos (Google News RSS) e apresenta trechos disponíveis. Sem um modelo generativo, não consegue sintetizar integralmente artigos longos nem validar de forma independente todas as afirmações.',
  ].join('\n\n');
}
