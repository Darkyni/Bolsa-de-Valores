import { describe, expect, it } from "vitest";
import { GLOBAL_EQUITY_NEWS_CATALOG } from "../lib/global-equities/news-catalog";

describe("global equity news catalog coverage", () => {
  it("provides issuer/fund name and sector metadata for all catalog assets", () => {
    expect(Object.keys(GLOBAL_EQUITY_NEWS_CATALOG)).toHaveLength(103);
    for (const profile of Object.values(GLOBAL_EQUITY_NEWS_CATALOG)) {
      expect(profile.name.length).toBeGreaterThan(1);
      expect(profile.sector.length).toBeGreaterThan(1);
    }
  });

  it("identifies major ETF families and their managers", () => {
    expect(GLOBAL_EQUITY_NEWS_CATALOG["AAPL"].isEtf).toBe(false);
    expect(GLOBAL_EQUITY_NEWS_CATALOG["BAIQ39"].isEtf).toBe(true);
    expect(GLOBAL_EQUITY_NEWS_CATALOG["BAIQ39"].manager).toContain("Global X");
    expect(GLOBAL_EQUITY_NEWS_CATALOG["AZN.L"].name).toBe("AstraZeneca");
  });
});
