import { describe, expect, it } from "vitest";
import { parseBcbFeed } from "../lib/news/rss";

describe("official BCB RSS parser", () => {
  it("parses RSS, decodes entities and preserves source links", () => {
    const xml = `<rss><channel><item><title>BC divulga IPCA &amp; juros</title><link>https://www.bcb.gov.br/noticias/teste</link><pubDate>Fri, 27 Nov 2026 10:00:00 GMT</pubDate><description><![CDATA[Indicadores &amp; economia]]></description></item></channel></rss>`;
    const result = parseBcbFeed(xml);
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("BC divulga IPCA & juros");
    expect(result[0].url).toBe("https://www.bcb.gov.br/noticias/teste");
    expect(result[0].publishedAt).toBe("2026-11-27T10:00:00.000Z");
  });
  it("rejects external links and deduplicates entries", () => {
    const xml = `<rss><item><title>A</title><link>https://evil.example/a</link></item><item><title>B</title><link>https://www.bcb.gov.br/b</link></item><item><title>B duplicado</title><link>https://www.bcb.gov.br/b</link></item></rss>`;
    expect(parseBcbFeed(xml).map((item) => item.title)).toEqual(["B"]);
  });
  it("supports Atom href links and caps payload size", () => {
    const xml = `<feed><entry><title>Notícia</title><link href="https://www.bcb.gov.br/noticia/1"/><updated>2026-11-27T10:00:00Z</updated></entry></feed>`;
    expect(parseBcbFeed(xml)[0].url).toContain("/noticia/1");
    expect(() => parseBcbFeed("x".repeat(2_000_001))).toThrow();
  });
});
