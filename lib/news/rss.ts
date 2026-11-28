export type FeedArticle = { title: string; url: string; publishedAt: string | null; summary: string | null };

function decodeEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)));
}

function textTag(block: string, names: string[]): string | null {
  for (const name of names) {
    const match = block.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)<\\/${name}\\s*>`, "i"));
    if (match?.[1]) return decodeEntities(match[1]).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
  return null;
}

function itemLink(block: string): string | null {
  const textLink = block.match(/<link\b[^>]*>([\s\S]*?)<\/link\s*>/i)?.[1];
  const hrefLink = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?\s*>/i)?.[1];
  const raw = decodeEntities((textLink || hrefLink || "").trim());
  if (!raw) return null;
  try {
    const url = new URL(raw, "https://www.bcb.gov.br");
    return url.protocol === "https:" && (url.hostname === "www.bcb.gov.br" || url.hostname === "bcb.gov.br") ? url.toString() : null;
  } catch { return null; }
}

/** Parse a bounded RSS 2.0 or Atom feed and accept only official BCB links. */
export function parseBcbFeed(xml: string, limit = 20): FeedArticle[] {
  if (xml.length > 2_000_000) throw new Error("Feed excede o limite de tamanho.");
  const blocks = [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)];
  const articles: FeedArticle[] = [];
  const seen = new Set<string>();
  for (const match of blocks) {
    const block = match[2];
    const title = textTag(block, ["title"]);
    const url = itemLink(block);
    if (!title || !url || seen.has(url)) continue;
    seen.add(url);
    const published = textTag(block, ["pubDate", "published", "updated", "dc:date"]);
    const timestamp = published ? Date.parse(published) : NaN;
    const summary = textTag(block, ["description", "summary", "content"]);
    articles.push({
      title: title.slice(0, 240),
      url,
      publishedAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null,
      summary: summary ? summary.slice(0, 360) : null,
    });
  }
  return articles.sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0)).slice(0, Math.max(1, Math.min(limit, 50)));
}
