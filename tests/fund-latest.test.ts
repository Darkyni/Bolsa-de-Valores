import { describe, expect, it } from "vitest";
import { summarizeLatestFundObservations } from "../lib/funds/latest";

describe("latest CVM fund observation summary", () => {
  it("selects the latest competence and sums additive subclass measures", () => {
    const result = summarizeLatestFundObservations([
      { competence_date: "2026-11-26", net_asset_value: 100, quota_value: 10, subscriptions: 5, redemptions: 2, investor_count: 10 },
      { competence_date: "2026-11-27", net_asset_value: 70, quota_value: 7, subscriptions: 3, redemptions: 1, investor_count: 4 },
      { competence_date: "2026-11-27", net_asset_value: 30, quota_value: 3, subscriptions: 2, redemptions: 1, investor_count: 6 },
    ]);
    expect(result?.competence_date).toBe("2026-11-27");
    expect(result?.net_asset_value).toBe(100);
    expect(result?.subscriptions).toBe(5);
    expect(result?.redemptions).toBe(2);
    expect(result?.quota_value).toBeNull();
    expect(result?.investor_count).toBeNull();
  });
  it("preserves non-additive values for one subclass and handles empty input", () => {
    expect(summarizeLatestFundObservations([{ competence_date: "2026-11-27", net_asset_value: "10.5", quota_value: "2.5", subscriptions: null, redemptions: 0, investor_count: 12 }])?.quota_value).toBe(2.5);
    expect(summarizeLatestFundObservations([])).toBeNull();
  });
});
