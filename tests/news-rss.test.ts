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

import { parseGlobalFeed } from "../lib/news/global-rss";

describe("global RSS parser", () => {
  it("normalizes Atom entries and source metadata", () => {
    const xml = '<feed><entry><title>Global rates &amp; inflation</title><link href="https://www.federalreserve.gov/newsevents/test.htm"/><updated>2026-11-28T12:00:00Z</updated><summary>Policy outlook</summary></entry></feed>';
    const result = parseGlobalFeed(xml, "https://www.federalreserve.gov/feeds/press_all.xml", "Federal Reserve", "Estados Unidos");
    expect(result).toHaveLength(1);
    expect(result[0].title).toBe("Global rates & inflation");
    expect(result[0].source).toBe("Federal Reserve");
    expect(result[0].region).toBe("Estados Unidos");
  });
  it("rejects non-HTTPS URLs, deduplicates and limits oversized feeds", () => {
    const xml = '<rss><item><title>Bad</title><link>javascript:alert(1)</link></item><item><title>Good</title><link>https://www.imf.org/a</link></item><item><title>Duplicate</title><link>https://www.imf.org/a</link></item></rss>';
    expect(parseGlobalFeed(xml, "https://www.imf.org/rss", "IMF", "Global").map((item) => item.title)).toEqual(["Good"]);
    expect(() => parseGlobalFeed("x".repeat(2_000_001), "https://www.imf.org", "IMF", "Global")).toThrow();
  });
});
