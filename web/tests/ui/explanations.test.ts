import { describe, expect, it } from "vitest";
import { ScaleDegree as D, SessionScore } from "../../src/core";
import type { DegreeResult, MasteryProgress } from "../../src/core";
import { masteryChecks, needsReviewExplanation, sessionProgressText, termsIn, toPassExplanation } from "../../src/ui/explanations";

const degree = (value: D, correct: number, answers: number): DegreeResult => ({
  degree: value,
  correct,
  answers,
  ...(answers > 0 ? { accuracy: correct / answers } : {}),
  isMet: false,
});

function progress(degrees: DegreeResult[], attempts = 0, overallAccuracy?: number): MasteryProgress {
  return {
    attempts,
    overallAccuracy,
    degrees,
    weakestDegree: degrees[0],
    days: 1,
    hasEnoughAttempts: false,
    isOverallMet: false,
    isEveryDegreeMet: false,
    hasEnoughDays: false,
    isMet: false,
  };
}

const texts = (checked: MasteryProgress, name = "do") => masteryChecks(checked, name).map(({ text }) => text);

describe("termsIn", () => {
  it("finds the glossary's words whatever their case", () => {
    expect(termsIn("Cadence, then the Tonic Triad").map(({ term }) => term)).toEqual(["cadence", "tonic triad"]);
  });

  it("finds nothing in plain or empty text", () => {
    expect(termsIn("Hear do in both octaves")).toEqual([]);
    expect(termsIn("")).toEqual([]);
  });
});

describe("sessionProgressText", () => {
  const scored = (...credits: number[]): SessionScore => {
    const score = new SessionScore();
    for (const credit of credits) score.record(credit);
    return score;
  };

  it("counts the right answers when none earned partial credit", () => {
    expect(sessionProgressText(3, 20, scored(1, 0))).toBe("Question 3 of 20, 1 correct");
  });

  it("gives the rounded share of notes right once one earned partial credit", () => {
    expect(sessionProgressText(3, 20, scored(1, 2 / 3, 0))).toBe("Question 3 of 20, 56% right");
    expect(sessionProgressText(2, null, scored(2 / 3))).toBe("Question 2, 67% right");
  });
});

describe("needsReviewExplanation", () => {
  it("speaks of the notes in the latest questions", () => {
    expect(needsReviewExplanation).toBe(
      "Mastered, but fewer than 70% of the notes in your last 20 questions were right. Practise it again.",
    );
  });
});

describe("masteryChecks", () => {
  it("rounds percentages down, so one isn't shown as reaching what it doesn't meet", () => {
    const checked = texts(progress([degree(D.one, 4, 5)], 13, 11 / 13));
    expect(checked[1]).toBe("Get 85% of notes right: 84% so far");
    expect(checked[2]).toBe("Get each note of the scale 80% right: do is lowest, at 80%");
  });

  it("says there are none yet with no answers", () => {
    const checked = texts(progress([degree(D.one, 0, 0)]));
    expect(checked[1]).toBe("Get 85% of notes right: none yet");
    expect(checked[2]).toBe("Get each note of the scale 80% right: no answers yet");
  });

  it("names the weakest note without answers when others have some", () => {
    const checked = texts(progress([degree(D.one, 0, 0), degree(D.five, 2, 2)], 2, 1));
    expect(checked[2]).toBe("Get each note of the scale 80% right: none for do yet");
  });
});

describe("toPassExplanation", () => {
  it("says to master others too when the core exercises don't cover the points", () => {
    expect(toPassExplanation(["1 note"], true)).toBe(
      "To pass this lesson, master “1 note”. Then master others until the bar is full; harder ones fill it more.",
    );
  });

  it("joins several core exercises with and", () => {
    expect(toPassExplanation(["1 note", "3 notes"], false)).toBe("To pass this lesson, master “1 note” and “3 notes”.");
  });
});
