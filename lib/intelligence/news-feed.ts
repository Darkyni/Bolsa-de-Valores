import { createHash } from 'node:crypto';
export type FeedItem = { title: string; url: string; description: string | null; author: string | null; publishedAt: string | null };
const TRUSTED = ['feeds.bbci.co.uk','rss.dw.com','www.theguardian.com','feeds.npr.org','www.npr.org','agenciabrasil.ebc.com.br','www.aljazeera.com','rss.cnn.com'];
export function isTrustedFeedUrl(raw: string): boolean {
  try { const u = new URL(raw); return u.protocol === 'https:' && !u.username && !u.password && (!u.port || u.port === '443') && TRUSTED.includes(u.hostname); } catch { return false; }
}
function decodeCodePoint(value: number): string {
  if (!Number.isInteger(value) || value < 0 || value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff)) return '\uFFFD';
  return String.fromCodePoint(value);
}
function clean(s: string): string {
  return s.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1').replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => decodeCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => decodeCodePoint(parseInt(n, 16)))
    .replace(/\s+/g, ' ').trim();
}
function getTag(block: string, names: string[]): string | null {
  for (const name of names) {
    const m = block.match(new RegExp('<(?:[\\w.-]+:)?' + name + '(?:\\s[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w.-]+:)?' + name + '\\s*>', 'i'));
    if (m?.[1]) return clean(m[1]).slice(0, 5000) || null;
  }
  return null;
}
export function parseFeed(xml: string, feedUrl: string): FeedItem[] {
  if (xml.length > 2_000_000 || /<!DOCTYPE|<!ENTITY/i.test(xml)) return [];
  const blocks = [...xml.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map(m => m[2]);
  const base = new URL(feedUrl);
  return blocks.slice(0, 40).flatMap(block => {
    try {
      const title = getTag(block, ['title']);
      let link = getTag(block, ['link']);
      link = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*>/i)?.[1] || link;
      if (!title || !link) return [];
      const resolved = new URL(link, base);
      if (resolved.protocol !== 'https:' || resolved.username || resolved.password) return [];
      const raw = getTag(block, ['pubDate', 'published', 'updated', 'date']);
      const date = raw ? new Date(raw) : null;
      return [{
        title,
        url: resolved.toString().slice(0, 2048),
        description: getTag(block, ['description', 'summary', 'content']),
        author: getTag(block, ['author', 'creator', 'source']),
        publishedAt: date && !Number.isNaN(date.getTime()) ? date.toISOString() : null,
      }];
    } catch {
      // Malformed entities or dates in one feed item must not abort the whole feed.
      return [];
    }
  });
}
export function detectNewsLanguage(title: string, description: string | null): string {
  const text = (' ' + (title + ' ' + (description || '')).toLocaleLowerCase('pt-BR') + ' ').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const vocab: Record<string, string[]> = {
    en: [' the ', ' and ', ' with ', ' says ', ' government ', ' world ', ' market ', ' research '],
    pt: [' de ', ' para ', ' com ', ' governo ', ' mercado ', ' pesquisa ', ' brasileiro ', ' economia '],
    es: [' el ', ' los ', ' para ', ' con ', ' gobierno ', ' mercado ', ' investigacion ', ' economia '],
  };
  const scores = Object.entries(vocab).map(([language, words]) => ({ language, score: words.filter(word => text.includes(word)).length })).sort((a, b) => b.score - a.score);
  return scores[0]?.score >= 2 && scores[0].score > scores[1].score ? scores[0].language : 'und';
}
export function classifyNews(title: string, description: string | null): string[] {
  const text = (title + ' ' + (description || '')).toLocaleLowerCase('pt-BR');
  const rules: Array<[string, string[]]> = [
    ['economia', ['economia', 'inflação', 'juros', 'banco central', 'mercado', 'bolsa', 'ações', 'dólar']],
    ['tecnologia', ['tecnologia', 'inteligência artificial', 'software', 'chip', 'semicondutor', 'cibersegurança']],
    ['politica', ['governo', 'presidente', 'congresso', 'eleição', 'ministro', 'parlamento']],
    ['geopolitica', ['guerra', 'sanção', 'diplomacia', 'otan', 'conflito', 'geopolítica']],
    ['ciencia', ['pesquisa', 'cientistas', 'estudo', 'universidade', 'descoberta', 'ciência']],
    ['energia_meio_ambiente', ['energia', 'petróleo', 'clima', 'ambiental', 'emissões', 'renovável']],
  ];
  const matches = rules.filter(([, terms]) => terms.some(term => text.includes(term))).map(([category]) => category);
  return matches.length ? matches : ['geral'];
}
export function newsContentHash(url: string): string {
  return createHash('sha256').update(url.trim().toLowerCase()).digest('hex');
}
