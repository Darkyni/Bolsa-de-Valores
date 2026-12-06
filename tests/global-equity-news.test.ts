import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../app/api/global-equities/news/route";

afterEach(() => vi.unstubAllGlobals());

const feed = (title: string, link: string, source = "Publisher") =>
  `<rss><channel><item><title>${title}</title><link>${link}</link><pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate><description>${title} market update</description><source>${source}</source></item></channel></rss>`;

describe("global-equity news search", () => {
  it("uses company-name matching and deduplicates the same story across feeds", async () => {
    const article = feed("NVIDIA announces new data center GPU", "https://publisher.example/nvidia-story");
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("translate.googleapis.com")) return new Response(JSON.stringify([[["NVIDIA anuncia nova GPU para data center"]]]));
      return new Response(article, { status: 200, headers: { "Content-Type": "application/rss+xml" } });
    }));
    const response = await GET(new NextRequest("https://app.example/api/global-equities/news?symbol=NVDA"));
    const payload = await response.json();
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0].relationshipType).toBe("company");
    expect(payload.items[0].link).toBe("https://publisher.example/nvidia-story");
  });

  it("falls back to ticker-only search for a catalog asset without a configured profile", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("translate.googleapis.com")) return new Response(JSON.stringify([[["Notícia do ticker"]]]));
      return new Response(feed("ZZZX reports market results", "https://publisher.example/zzzx"), { status: 200 });
    }));
    const response = await GET(new NextRequest("https://app.example/api/global-equities/news?symbol=ZZZX"));
    const payload = await response.json();
    expect(payload.profileConfigured).toBe(false);
    expect(payload.items[0].relationshipType).toBe("ticker");
  });

  it("returns an explicit empty state instead of fabricating ETF news", async () => {
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("translate.googleapis.com")) return new Response(JSON.stringify([[["tradução"]]]));
      return new Response("<rss><channel></channel></rss>", { status: 200 });
    }));
    const response = await GET(new NextRequest("https://app.example/api/global-equities/news?symbol=IHAK"));
    const payload = await response.json();
    expect(payload.items).toEqual([]);
    expect(payload.coverage).toBe("no_matching_results");
    expect(payload.note).toContain("não retornaram conteúdo");
  });
});
