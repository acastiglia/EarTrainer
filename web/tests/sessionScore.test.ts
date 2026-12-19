import { describe, expect, it } from "vitest";
import { SessionScore } from "../src/core";

describe("SessionScore", () => {
  it("tracks answers and streaks", () => {
    const score = new SessionScore();
    expect(score.accuracy).toBeUndefined();
    for (const isCorrect of [true, true, false, true, true, true]) score.record(isCorrect);
    expect(score.answered).toBe(6);
    expect(score.correct).toBe(5);
    expect(score.streak).toBe(3);
    expect(score.bestStreak).toBe(3);
    expect(score.accuracy).toBeCloseTo(5 / 6, 9);
  });

  it("keeps the best streak after a miss", () => {
    const score = new SessionScore();
    for (const isCorrect of [true, true, true, false]) score.record(isCorrect);
    expect(score.streak).toBe(0);
    expect(score.bestStreak).toBe(3);
  });
});
