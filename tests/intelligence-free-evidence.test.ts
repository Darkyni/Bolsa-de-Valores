import { describe, expect, it } from 'vitest';
import { buildFreeEvidenceAnswer } from '../lib/intelligence/free-evidence';

describe('Krypton free evidence response', () => {
  it('does not invent an answer when web search and private memory have no match', () => {
    const answer = buildFreeEvidenceAnswer('Qual a notícia de hoje?', []);
    expect(answer).toContain('Não encontrei resultados utilizáveis nas fontes abertas');
    expect(answer).toContain('Pesquisa em tempo real realizada');
    expect(answer).not.toContain('[N1]');
  });

  it('shows source identifiers, verification status and bounded excerpts', () => {
    const answer = buildFreeEvidenceAnswer('Pergunta', [{
      id: 'N1',
      title: 'Notícia de exemplo',
      publisher: 'Fonte pública',
      verification: 'unverified',
      excerpt: 'Trecho documental.',
    }]);
    expect(answer).toContain('[N1] Notícia de exemplo — Fonte pública');
    expect(answer).toContain('Origem: Acervo privado. Status: unverified.');
    expect(answer).toContain('Trecho documental.');
    expect(answer).toContain('não foi gerada por um modelo de linguagem');
  });

  it('shows live web source links and their unverified status', () => {
    const answer = buildFreeEvidenceAnswer('O que aconteceu com a Cloudflare?', [{
      id: 'W1',
      type: 'live_web',
      title: 'Cloudflare reports quarterly results',
      publisher: 'Example News',
      verification: 'unverified',
      excerpt: 'Revenue increased during the quarter.',
      url: 'https://example.com/news/cloudflare',
    }]);
    expect(answer).toContain('[W1] Cloudflare reports quarterly results');
    expect(answer).toContain('Origem: Pesquisa web ao vivo. Status: unverified.');
    expect(answer).toContain('Link: https://example.com/news/cloudflare');
    expect(answer).toContain('não foram verificados independentemente');
  });

  it('limits the number and length of displayed source excerpts', () => {
    const evidence = Array.from({ length: 12 }, (_, index) => ({
      id: `N${index + 1}`,
      title: `Fonte ${index + 1}`,
      excerpt: 'x'.repeat(2000),
    }));
    const answer = buildFreeEvidenceAnswer('q'.repeat(1000), evidence);
    expect(answer).toContain('[N8]');
    expect(answer).not.toContain('[N9]');
    expect(answer).not.toContain('q'.repeat(501));
    expect(answer).not.toContain('x'.repeat(901));
  });
});
