export type GlobalFeedArticle = { title: string; url: string; publishedAt: string | null; summary: string | null; source: string; region: string; sourceUrl?: string };

function decode(value: string): string {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)));
}
function cleanSummary(value: string | null): string | null {
  if (!value) return null;
  const cleaned = value
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned || null;
}
function tag(block: string, names: string[]): string | null {
  for (const name of names) {
    const match = block.match(new RegExp("<" + name + "\\b[^>]*>([\\s\\S]*?)<\\/" + name + "\\s*>", "i"));
    if (match?.[1]) return decode(match[1]).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  }
  return null;
}
function link(block: string, base: string): string | null {
  const atom = block.match(/<link\b[^>]*href=["']([^"']+)["'][^>]*\/?\s*>/i)?.[1];
  const rss = block.match(/<link\b[^>]*>([\s\S]*?)<\/link\s*>/i)?.[1];
  const raw = decode((atom || rss || "").trim());
  if (!raw) return null;
  try { const parsed = new URL(raw, base); return parsed.protocol === "https:" ? parsed.toString() : null; } catch { return null; }
}
export function parseGlobalFeed(xml: string, base: string, source: string, region: string, limit = 12): GlobalFeedArticle[] {
  if (xml.length > 2_000_000) throw new Error("Feed global excede o limite permitido.");
  const blocks = [...xml.matchAll(/<(item|entry)\b[^>]*>([\s\S]*?)<\/\1\s*>/gi)];
  const seen = new Set<string>();
  return blocks.flatMap((match) => {
    const block = match[2]; const title = tag(block, ["title"]); const url = link(block, base);
    const publisherUrl = block.match(/<source\b[^>]*url=["']([^"']+)["'][^>]*>/i)?.[1];
    let sourceUrl: string | undefined;
    try { if (publisherUrl) sourceUrl = new URL(decode(publisherUrl), base).toString(); } catch { sourceUrl = undefined; }
    if (!title || !url || seen.has(url)) return [];
    seen.add(url);
    const date = tag(block, ["pubDate", "published", "updated", "dc:date"]);
    const timestamp = date ? Date.parse(date) : NaN;
    const summary = cleanSummary(tag(block, ["description", "summary", "content"]));
    return [{ title: title.slice(0, 240), url, sourceUrl, publishedAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null, summary: summary?.slice(0, 360) ?? null, source, region }];
  }).sort((a, b) => (Date.parse(b.publishedAt ?? "") || 0) - (Date.parse(a.publishedAt ?? "") || 0)).slice(0, limit);
}
