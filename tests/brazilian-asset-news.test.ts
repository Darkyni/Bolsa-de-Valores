import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "../app/api/news/asset/intelligence/route";

afterEach(() => vi.unstubAllGlobals());

describe("Brazilian asset news intelligence", () => {
  it("searches issuer name separately from ticker and labels the relationship", async () => {
    const xml = '<rss><channel><item><title>Banco do Brasil divulga resultados trimestrais</title><link>https://news.example/bbas3-results</link><pubDate>Fri, 04 Dec 2026 10:00:00 GMT</pubDate><description>Banco do Brasil apresentou seus resultados.</description></item></channel></rss>';
    vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL) => {
      const url = new URL(String(input));
      const query = url.searchParams.get("q") ?? "";
      return new Response(query === "Banco do Brasil when:90d" ? xml : "<rss><channel></channel></rss>", { status: 200 });
    }));
    const response = await GET(new NextRequest("https://app.example/api/news/asset/intelligence?asset=BBAS3&name=Banco%20do%20Brasil"));
    const payload = await response.json();
    expect(payload.asset.articles).toHaveLength(1);
    expect(payload.asset.articles[0].relationshipType).toBe("company");
    expect(payload.asset.name).toBe("Banco do Brasil");
  });
});
