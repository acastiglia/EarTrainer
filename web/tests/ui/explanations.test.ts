import { describe, expect, it } from "vitest";
import { ScaleDegree as D } from "../../src/core";
import type { DegreeResult, MasteryProgress } from "../../src/core";
import { masteryChecks, termsIn, toPassExplanation } from "../../src/ui/explanations";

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

describe("masteryChecks", () => {
  it("rounds percentages down, so one isn't shown as reaching what it doesn't meet", () => {
    const checked = texts(progress([degree(D.one, 4, 5)], 13, 11 / 13));
    expect(checked[1]).toBe("Get 85% right: 84% so far");
    expect(checked[2]).toBe("Get every note 80% right: do is lowest, at 80%");
  });

  it("says there are none yet with no answers", () => {
    const checked = texts(progress([degree(D.one, 0, 0)]));
    expect(checked[1]).toBe("Get 85% right: none yet");
    expect(checked[2]).toBe("Get every note 80% right: no answers yet");
  });

  it("names the weakest note without answers when others have some", () => {
    const checked = texts(progress([degree(D.one, 0, 0), degree(D.five, 2, 2)], 2, 1));
    expect(checked[2]).toBe("Get every note 80% right: none for do yet");
  });
});

describe("toPassExplanation", () => {
  it("says to master others too when the core exercises don't cover the points", () => {
    expect(toPassExplanation(["1 note"], true)).toBe(
      "To pass this course, master “1 note”. Then master others until the bar is full; harder ones fill it more.",
    );
  });

  it("joins several core exercises with and", () => {
    expect(toPassExplanation(["1 note", "3 notes"], false)).toBe("To pass this course, master “1 note” and “3 notes”.");
  });
});
