import { createClient } from '@supabase/supabase-js';
import { classifyNews, detectNewsLanguage, newsContentHash, parseFeed } from '@/lib/intelligence/news-feed';

export type LiveWebResult = {
  title: string;
  url: string;
  publisher: string;
  description: string;
  publishedAt: string | null;
  provider: 'Google Notícias' | 'Bing Notícias' | 'DuckDuckGo';
  verification: 'unverified';
};

const MAX_QUERY = 220;
const MAX_RESULTS = 12;
const STOP_WORDS = new Set(['sobre','para','como','qual','quais','quando','onde','porque','porquê','com','sem','uma','uns','das','dos','que','por','the','and','for','from','with','what','when','where','does','this','that','how','why','who','are','was','were','will','can','should','would','could']);

function normalizeQuery(value: string) {
  return value.replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_QUERY);
}

export function extractLiveSearchQueries(question: string): string[] {
  const full = normalizeQuery(question);
  const tokens = full.match(/[\p{L}\p{N}][\p{L}\p{N}.-]{1,}/gu) || [];
  const important = [...new Set(tokens.filter((token) => !STOP_WORDS.has(token.toLocaleLowerCase('pt-BR'))))].slice(0, 8);
  const focused = normalizeQuery(important.join(' '));
  return [...new Set([full, focused].filter((query) => query.length >= 3))].slice(0, 2);
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n: string) => {
      const code = Number(n);
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '\uFFFD';
    });
}

function plainText(value: string): string {
  return decodeHtml(value.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ').trim().slice(0, 1200);
}

export function parseDuckDuckGoResults(html: string): LiveWebResult[] {
  if (html.length > 2_000_000 || /captcha|anomaly-modal/i.test(html.slice(0, 120_000))) return [];
  const blocks = html.match(/<div[^>]+class=["'][^"']*result[^"']*["'][^>]*>[\s\S]*?(?=<div[^>]+class=["'][^"']*result[^"']*["']|$)/gi) || [];
  return blocks.slice(0, 10).flatMap((block) => {
    const anchor = block.match(/<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i)
      || block.match(/<a[^>]+href=["']([^"']+)["'][^>]+class=["'][^"']*result__a[^"']*["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!anchor) return [];
    let url = decodeHtml(anchor[1]);
    try {
      const parsed = new URL(url, 'https://html.duckduckgo.com');
      if (parsed.hostname.endsWith('duckduckgo.com')) {
        const target = parsed.searchParams.get('uddg');
        if (target) url = target;
      }
      const destination = new URL(url);
      if (destination.protocol !== 'https:' || destination.username || destination.password) return [];
      const snippetMatch = block.match(/<(?:a|div)[^>]+class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/(?:a|div)>/i);
      return [{
        title: plainText(anchor[2]).slice(0, 300),
        url: destination.toString().slice(0, 2048),
        publisher: destination.hostname.replace(/^www\./, ''),
        description: snippetMatch ? plainText(snippetMatch[1]) : '',
        publishedAt: null,
        provider: 'DuckDuckGo' as const,
        verification: 'unverified' as const,
      }].filter((item) => item.title.length >= 4);
    } catch {
      return [];
    }
  });
}

async function fetchDuckDuckGo(query: string): Promise<LiveWebResult[]> {
  const url = new URL('https://html.duckduckgo.com/html/');
  url.searchParams.set('q', query);
  const response = await fetch(url, {
    headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; KryptonResearch/1.0)' },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('DuckDuckGo HTTP ' + response.status);
  return parseDuckDuckGoResults(await response.text());
}

async function fetchGoogleNews(query: string): Promise<LiveWebResult[]> {
  const url = new URL('https://news.google.com/rss/search');
  url.searchParams.set('q', query);
  url.searchParams.set('hl', 'pt-BR');
  url.searchParams.set('gl', 'BR');
  url.searchParams.set('ceid', 'BR:pt-419');
  const response = await fetch(url, {
    headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Google Notícias HTTP ' + response.status);
  return parseFeed(await response.text(), url.toString()).map((item) => ({
    title: item.title,
    url: item.url,
    publisher: item.author || 'Google Notícias (publicação agregada)',
    description: item.description || '',
    publishedAt: item.publishedAt,
    provider: 'Google Notícias' as const,
    verification: 'unverified' as const,
  }));
}

async function fetchBingNews(query: string): Promise<LiveWebResult[]> {
  const url = new URL('https://www.bing.com/news/search');
  url.searchParams.set('q', query);
  url.searchParams.set('format', 'rss');
  const response = await fetch(url, {
    headers: { Accept: 'application/rss+xml, application/xml, text/xml' },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error('Bing Notícias HTTP ' + response.status);
  return parseFeed(await response.text(), url.toString()).map((item) => ({
    title: item.title,
    url: item.url,
    publisher: item.author || 'Bing Notícias (publicação agregada)',
    description: item.description || '',
    publishedAt: item.publishedAt,
    provider: 'Bing Notícias' as const,
    verification: 'unverified' as const,
  }));
}

function canonicalUrl(raw: string): string {
  try {
    const url = new URL(raw);
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|ocid$)/i.test(key)) url.searchParams.delete(key);
    }
    return url.toString().replace(/\/$/, '');
  } catch {
    return raw;
  }
}

export async function searchLiveWeb(question: string): Promise<{ results: LiveWebResult[]; providers: string[]; failures: string[]; checkedAt: string }> {
  const queries = extractLiveSearchQueries(question);
  const tasks = queries.flatMap((query) => [
    { name: 'DuckDuckGo', run: () => fetchDuckDuckGo(query) },
    { name: 'Google Notícias', run: () => fetchGoogleNews(query) },
    { name: 'Bing Notícias', run: () => fetchBingNews(query) },
  ]);
  const settled = await Promise.allSettled(tasks.map((task) => task.run()));
  const providers = [...new Set(settled.flatMap((result, index) => result.status === 'fulfilled' ? [tasks[index].name] : []))];
  const failures = settled.flatMap((result, index) => result.status === 'rejected'
    ? [tasks[index].name + ': ' + (result.reason instanceof Error ? result.reason.message : 'falha na consulta')]
    : []);
  const seen = new Set<string>();
  const results = settled.flatMap((result) => result.status === 'fulfilled' ? result.value : [])
    .filter((item) => {
      const key = canonicalUrl(item.url);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => (Date.parse(b.publishedAt || '') || 0) - (Date.parse(a.publishedAt || '') || 0))
    .slice(0, MAX_RESULTS);
  return { results, providers, failures, checkedAt: new Date().toISOString() };
}

export async function archiveLiveWebResults(input: {
  workspaceId: string;
  ownerUserId: string;
  results: LiveWebResult[];
}): Promise<{ archived: number; memoryRecords: number }> {
  if (!input.results.length) return { archived: 0, memoryRecords: 0 };
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return { archived: 0, memoryRecords: 0 };
  const db = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const rows = input.results.slice(0, MAX_RESULTS).map((item) => ({
    workspace_id: input.workspaceId,
    owner_user_id: input.ownerUserId,
    source_id: null,
    title: item.title.slice(0, 1000),
    url: item.url.slice(0, 2048),
    publisher: item.publisher.slice(0, 240),
    description: item.description.slice(0, 5000),
    content_excerpt: item.description.slice(0, 5000),
    language: detectNewsLanguage(item.title, item.description),
    categories: classifyNews(item.title, item.description),
    published_at: item.publishedAt,
    content_hash: newsContentHash(item.url),
    verification_status: 'unverified',
    processing_status: 'indexed',
  }));
  const { error: upsertError } = await db.from('krypton_ai_news_articles')
    .upsert(rows, { onConflict: 'workspace_id,url', ignoreDuplicates: true });
  if (upsertError) return { archived: 0, memoryRecords: 0 };
  const { data: articles, error: articleError } = await db.from('krypton_ai_news_articles')
    .select('id,title,url,publisher,description,categories,published_at')
    .eq('workspace_id', input.workspaceId).eq('owner_user_id', input.ownerUserId)
    .in('url', rows.map((row) => row.url));
  if (articleError || !articles?.length) return { archived: 0, memoryRecords: 0 };
  const memoryRows = articles.map((article) => ({
    workspace_id: input.workspaceId,
    owner_user_id: input.ownerUserId,
    source_record_id: article.id,
    memory_type: 'source_note',
    title: String(article.title).slice(0, 240),
    content: [article.title, article.description || ''].filter(Boolean).join('\n\n').slice(0, 50000),
    source_refs: [{ type: 'news_article', article_id: article.id, url: article.url, publisher: article.publisher, published_at: article.published_at }],
    tags: [...new Set([...(Array.isArray(article.categories) ? article.categories : []), 'live_web_research'])],
    verification_status: 'unverified',
    observed_at: article.published_at || new Date().toISOString(),
    metadata: { news_article_id: article.id, ingestion: 'live-web-search-v1', provider: 'open-web-search', warning: 'Search result snippets are unverified source material.' },
  }));
  const { data: memories, error: memoryError } = await db.from('krypton_ai_memory_items')
    .upsert(memoryRows, { onConflict: 'source_record_id', ignoreDuplicates: true }).select('id');
  return { archived: articles.length, memoryRecords: memoryError ? 0 : memories?.length || 0 };
}
