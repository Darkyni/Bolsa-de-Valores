export type PublicWebResult = {
  id: string;
  title: string;
  url: string;
  publisher: string | null;
  publishedAt: string | null;
  excerpt: string;
  verification: 'publisher_feed_unverified' | 'encyclopedia_secondary_source' | 'web_search_unverified';
};

function decodeXml(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => {
      const point = Number.parseInt(code, 16);
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : '\uFFFD';
    })
    .replace(/&#(\d+);/g, (_, code: string) => {
      const point = Number(code);
      return point > 0 && point <= 0x10ffff && !(point >= 0xd800 && point <= 0xdfff) ? String.fromCodePoint(point) : '\uFFFD';
    })
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function tag(block: string, name: string): string | null {
  const match = block.match(new RegExp('<' + name + '\\b[^>]*>([\\s\\S]*?)<\\/' + name + '\\s*>', 'i'));
  return match?.[1] ? decodeXml(match[1]) : null;
}

async function searchWikipedia(query: string): Promise<PublicWebResult[]> {
  const searchUrl = new URL('https://pt.wikipedia.org/w/api.php');
  searchUrl.searchParams.set('action', 'query');
  searchUrl.searchParams.set('list', 'search');
  searchUrl.searchParams.set('srsearch', query.slice(0, 160));
  searchUrl.searchParams.set('format', 'json');
  searchUrl.searchParams.set('utf8', '1');
  searchUrl.searchParams.set('srlimit', '4');
  const response = await fetch(searchUrl, {
    headers: { Accept: 'application/json', 'User-Agent': 'KryptonResearch/1.0 (educational research)' },
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error('Pesquisa enciclopédica respondeu HTTP ' + response.status);
  const payload = await response.json() as { query?: { search?: Array<{ title: string; snippet?: string }> } };
  const matches = payload.query?.search ?? [];
  const pages = await Promise.all(matches.slice(0, 4).map(async (item, index) => {
    const summaryUrl = 'https://pt.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(item.title.replace(/ /g, '_'));
    try {
      const summaryResponse = await fetch(summaryUrl, {
        headers: { Accept: 'application/json', 'User-Agent': 'KryptonResearch/1.0 (educational research)' },
        cache: 'no-store',
        signal: AbortSignal.timeout(6_000),
      });
      if (!summaryResponse.ok) throw new Error('Resumo indisponível');
      const summary = await summaryResponse.json() as { extract?: string; content_urls?: { desktop?: { page?: string } }; title?: string };
      return {
        id: 'E' + (index + 1),
        title: summary.title || item.title,
        url: summary.content_urls?.desktop?.page || 'https://pt.wikipedia.org/wiki/' + encodeURIComponent(item.title.replace(/ /g, '_')),
        publisher: 'Wikipédia · enciclopédia colaborativa',
        publishedAt: null,
        excerpt: (summary.extract || decodeXml(item.snippet || '')).slice(0, 1200),
        verification: 'encyclopedia_secondary_source' as const,
      };
    } catch {
      return null;
    }
  }));
  return pages.filter((item): item is NonNullable<typeof item> => item !== null);
}

async function searchDuckDuckGo(query: string, limit: number): Promise<PublicWebResult[]> {
  const url = new URL('https://html.duckduckgo.com/html/');
  url.searchParams.set('q', query.slice(0, 180));
  const response = await fetch(url, {
    headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; KryptonResearch/1.0)' },
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error('DuckDuckGo respondeu HTTP ' + response.status);
  const html = await response.text();
  if (html.length > 3_000_000) throw new Error('Resposta de pesquisa excedeu o limite permitido.');
  const results: PublicWebResult[] = [];
  const seen = new Set<string>();
  const anchors = [...html.matchAll(/<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>([\\s\\S]*?)<\\/a>/gi)];
  for (const anchor of anchors) {
    let target: URL;
    try { target = new URL(decodeXml(anchor[1]), 'https://duckduckgo.com'); } catch { continue; }
    if (target.hostname === 'duckduckgo.com' && target.pathname.startsWith('/l/')) {
      const destination = target.searchParams.get('uddg');
      if (!destination) continue;
      try { target = new URL(destination); } catch { continue; }
    }
    if (target.protocol !== 'https:' || target.hostname.endsWith('duckduckgo.com') || seen.has(target.toString())) continue;
    seen.add(target.toString());
    const index = anchor.index;
    const after = html.slice(index + anchor[0].length, index + anchor[0].length + 1800);
    const snippetMatch = after.match(/class="result__snippet"[^>]*>([\\s\\S]*?)<\\/[^>]+>/i);
    results.push({
      id: 'D' + (results.length + 1),
      title: decodeXml(anchor[2]).slice(0, 260),
      url: target.toString(),
      publisher: target.hostname.replace(/^www\\./, ''),
      publishedAt: null,
      excerpt: snippetMatch ? decodeXml(snippetMatch[1]).slice(0, 1200) : decodeXml(anchor[2]).slice(0, 500),
      verification: 'web_search_unverified',
    });
    if (results.length >= Math.max(1, Math.min(limit, 8))) break;
  }
  return results;
}

/** Free public web retrieval: Wikipedia for general background and Google News RSS for current coverage. */
export async function searchPublicWeb(query: string, limit = 8): Promise<PublicWebResult[]> {
  const [encyclopediaResult, newsResult, webResult] = await Promise.allSettled([
    searchWikipedia(query),
    searchGoogleNews(query, limit),
    searchDuckDuckGo(query, limit),
  ]);
  if ([encyclopediaResult, newsResult, webResult].every(result => result.status === 'rejected')) {
    throw new Error('Todas as fontes públicas falharam nesta consulta. ' +
      [encyclopediaResult, newsResult, webResult].map((result, index) =>
        ['Wikipédia', 'Google News', 'DuckDuckGo'][index] + ': ' +
        (result.status === 'rejected' && result.reason instanceof Error ? result.reason.message : 'indisponível')
      ).join(' | '));
  }
  const encyclopedia = encyclopediaResult.status === 'fulfilled' ? encyclopediaResult.value : [];
  const news = newsResult.status === 'fulfilled' ? newsResult.value : [];
  const web = webResult.status === 'fulfilled' ? webResult.value : [];
  return [...web, ...encyclopedia, ...news].slice(0, Math.max(1, Math.min(limit, 12))).map((item, index) => ({
    ...item,
    id: (item.id.startsWith('E') ? 'E' : item.id.startsWith('D') ? 'D' : 'W') + (index + 1),
  }));
}

async function searchGoogleNews(query: string, limit: number): Promise<PublicWebResult[]> {
  const url = new URL('https://news.google.com/rss/search');
  url.searchParams.set('q', query.slice(0, 180));
  url.searchParams.set('hl', 'pt-BR');
  url.searchParams.set('gl', 'BR');
  url.searchParams.set('ceid', 'BR:pt-419');
  const response = await fetch(url, {
    headers: { Accept: 'application/rss+xml, application/xml, text/xml', 'User-Agent': 'KryptonResearch/1.0 (+https://bolsa-de-valores-henna.vercel.app)' },
    cache: 'no-store',
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error('Pesquisa pública respondeu HTTP ' + response.status);
  const xml = await response.text();
  if (xml.length > 2_000_000) throw new Error('Resposta da pesquisa excedeu o limite permitido.');
  const results: PublicWebResult[] = [];
  const seen = new Set<string>();
  for (const match of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item\s*>/gi)) {
    const block = match[1];
    const title = tag(block, 'title');
    const rawLink = tag(block, 'link');
    if (!title || !rawLink) continue;
    let parsed: URL;
    try { parsed = new URL(rawLink); } catch { continue; }
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'news.google.com') continue;
    const link = parsed.toString();
    if (seen.has(link)) continue;
    seen.add(link);
    const published = tag(block, 'pubDate');
    const timestamp = published ? Date.parse(published) : NaN;
    results.push({
      id: 'W' + (results.length + 1),
      title: title.slice(0, 260),
      url: link,
      publisher: tag(block, 'source'),
      publishedAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null,
      excerpt: (tag(block, 'description') || title).slice(0, 1200),
      verification: 'publisher_feed_unverified',
    });
    if (results.length >= Math.max(1, Math.min(limit, 12))) break;
  }
  return results;
}
