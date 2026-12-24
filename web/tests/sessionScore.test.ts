import { describe, expect, it } from "vitest";
import { SessionScore } from "../src/core";

describe("SessionScore", () => {
  it("tracks answers and streaks", () => {
    const score = new SessionScore();
    expect(score.accuracy).toBeUndefined();
    for (const credit of [1, 1, 0, 1, 1, 1]) score.record(credit);
    expect(score.answered).toBe(6);
    expect(score.correct).toBe(5);
    expect(score.streak).toBe(3);
    expect(score.bestStreak).toBe(3);
    expect(score.accuracy).toBeCloseTo(5 / 6, 9);
  });

  it("keeps the best streak after a miss", () => {
    const score = new SessionScore();
    for (const credit of [1, 1, 1, 0]) score.record(credit);
    expect(score.streak).toBe(0);
    expect(score.bestStreak).toBe(3);
  });

  it("adds a partly right item's share to the accuracy, but not to the correct count or streak", () => {
    const score = new SessionScore();
    for (const credit of [1, 2 / 3, 0]) score.record(credit);
    expect(score.answered).toBe(3);
    expect(score.correct).toBe(1);
    expect(score.credit).toBeCloseTo(5 / 3, 9);
    expect(score.accuracy).toBeCloseTo(5 / 9, 9);
    expect(score.streak).toBe(0);
    expect(score.bestStreak).toBe(1);
  });
});
