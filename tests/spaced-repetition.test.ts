import { describe, expect, it } from "vitest";
import { createReviewState, isReviewDue, reviewCard } from "../lib/learning/spaced-repetition";

describe("spaced repetition", () => {
  it("schedules increasing intervals after successful recall", () => {
    const first = reviewCard(createReviewState(new Date("2026-01-01T00:00:00Z")), 5, new Date("2026-01-01T00:00:00Z"));
    const second = reviewCard(first, 5, new Date("2026-01-02T00:00:00Z"));
    expect(first.intervalDays).toBe(1);
    expect(second.intervalDays).toBe(6);
  });
  it("resets interval after a failed recall", () => {
    const state = { repetitions: 4, easeFactor: 2.2, intervalDays: 20, dueAt: "2026-01-01T00:00:00Z" };
    expect(reviewCard(state, 1, new Date("2026-01-01T00:00:00Z")).intervalDays).toBe(1);
  });
  it("validates grades and detects due cards", () => {
    expect(() => reviewCard(createReviewState(), 6)).toThrow();
    expect(isReviewDue(createReviewState(new Date("2020-01-01T00:00:00Z")), new Date("2026-01-01T00:00:00Z"))).toBe(true);
  });
});
