import { describe, expect, it } from "vitest";
import { officialCalendarEvents } from "../lib/calendar/events";

describe("official Copom calendar", () => {
  it("contains only official published 2026 and 2027 meeting dates", () => {
    const dates = officialCalendarEvents.map((event) => event.date);
    expect(dates).toContain("2026-12-08");
    expect(dates).toContain("2026-12-09");
    expect(dates).toContain("2027-01-26");
    expect(dates).toContain("2027-12-08");
    expect(new Set(dates).size).toBe(dates.length);
  });
  it("attaches source attribution and does not invent meeting times", () => {
    expect(officialCalendarEvents.every((event) => event.source === "Banco Central do Brasil" && event.sourceUrl.startsWith("https://www.bcb.gov.br/"))).toBe(true);
    expect(officialCalendarEvents.every((event) => !("time" in event))).toBe(true);
  });
});
