import { describe, expect, it } from "vitest";
import { ScaleDegree as D, SessionHistory, defaultPlannerSettings, degreeWeights } from "../src/core";
import type { Attempt, DegreeWeighting, PlannerSettings, ScaleDegree, SessionRecord } from "../src/core";

const exercise = "0.0,4.0,7.0|cadence|every|oneOctave";
const otherCourseExercise = "0.0,4.0,7.0|drone|every|oneOctave";
const elsewhere = "diatonic|cadence|every|oneOctave";
const degrees: readonly ScaleDegree[] = [D.one, D.three, D.five];

/** One-note attempts of `identity` on `degree`, right or wrong as `results` say. */
function attempts(identity: string, degree: ScaleDegree, results: readonly boolean[]): Attempt[] {
  return results.map((correct) => ({
    exercise: identity,
    type: "dictation",
    difficulty: 1,
    key: 0,
    given: [],
    expected: [{ degree, octave: 0 }],
    answered: [correct ? degree : ((degree + 1) % 12) as ScaleDegree],
    replays: 0,
    seconds: 1,
  }));
}

const right = (count: number): boolean[] => Array(count).fill(true);
const wrong = (count: number): boolean[] => Array(count).fill(false);

function history(...sessionAttempts: Attempt[][]): SessionHistory {
  return new SessionHistory(
    sessionAttempts.map(
      (list): SessionRecord => ({
        version: 2,
        id: crypto.randomUUID(),
        startedAt: "2026-12-19T10:00:00.000Z",
        endedAt: "2026-12-19T10:05:00.000Z",
        exercise,
        settings: {
          noteSet: { id: "doMiSol", title: "Do, Mi, Sol", notes: [] },
          context: "cadence",
          cadenceFrequency: "every",
          keyboardRange: "oneOctave",
          playKeyArpeggio: false,
        },
        attempts: list,
        endedEarly: false,
      }),
    ),
  );
}

const path = (settings: PlannerSettings = defaultPlannerSettings): DegreeWeighting => ({
  newTones: [D.three],
  courseExercises: [exercise, otherCourseExercise],
  weakDegrees: true,
  settings,
});

const weakOnly: DegreeWeighting = { newTones: [], courseExercises: [], weakDegrees: true, settings: defaultPlannerSettings };

const weightsOf = (records: SessionHistory, weighting: DegreeWeighting = path()) =>
  Object.fromEntries(degreeWeights(degrees, exercise, records, weighting));

describe("degreeWeights", () => {
  it("weighs every degree 1 with nothing to weight", () => {
    expect(weightsOf(history(), weakOnly)).toEqual({ [D.one]: 1, [D.three]: 1, [D.five]: 1 });
  });

  it("doubles a new tone without answers", () => {
    expect(weightsOf(history())).toEqual({ [D.one]: 1, [D.three]: 2, [D.five]: 1 });
  });

  it("doubles a new tone until it has 20 answers across the course's exercises", () => {
    expect(weightsOf(history(attempts(exercise, D.three, right(10)), attempts(otherCourseExercise, D.three, right(9))))[D.three]).toBe(2);
    expect(weightsOf(history(attempts(exercise, D.three, right(10)), attempts(otherCourseExercise, D.three, right(10))))[D.three]).toBe(1);
  });

  it("doesn't count answers outside the course toward a new tone", () => {
    expect(weightsOf(history(attempts(elsewhere, D.three, right(30))))[D.three]).toBe(2);
  });

  it("weighs a degree below 80% over its last answers 1.5", () => {
    expect(weightsOf(history(attempts(exercise, D.five, [...right(3), ...wrong(2)])))[D.five]).toBe(1.5);
  });

  it("doesn't weigh a degree at exactly 80%", () => {
    expect(weightsOf(history(attempts(exercise, D.five, [...right(4), ...wrong(1)])))[D.five]).toBe(1);
  });

  it("doesn't judge a degree with fewer than 5 answers", () => {
    expect(weightsOf(history(attempts(exercise, D.five, wrong(4))))[D.five]).toBe(1);
  });

  it("judges a degree on its last 20 answers only", () => {
    expect(weightsOf(history(attempts(exercise, D.five, [...wrong(10), ...right(20)])))[D.five]).toBe(1);
    expect(weightsOf(history(attempts(exercise, D.five, [...wrong(10), ...right(15)])))[D.five]).toBe(1.5);
  });

  it("judges weak degrees in the item's exercise only", () => {
    expect(weightsOf(history(attempts(otherCourseExercise, D.five, wrong(10))))[D.five]).toBe(1);
  });

  it("multiplies the new and weak weights", () => {
    expect(weightsOf(history(attempts(exercise, D.three, wrong(5))))[D.three]).toBe(3);
  });

  it("leaves weak degrees alone when weak weighting is off", () => {
    expect(weightsOf(history(attempts(exercise, D.five, wrong(10))), { ...path(), weakDegrees: false })[D.five]).toBe(1);
  });

  it("caps every weight at the ratio times the least", () => {
    const settings = { ...defaultPlannerSettings, newToneWeight: 4, weakDegreeWeight: 2, maxDegreeWeightRatio: 3 };
    const records = history(attempts(exercise, D.three, wrong(5)), attempts(exercise, D.five, wrong(5)));
    expect(weightsOf(records, path(settings))).toEqual({ [D.one]: 1, [D.three]: 3, [D.five]: 2 });
  });

  it("caps relative to the least weight, not to 1", () => {
    const settings = { ...defaultPlannerSettings, newToneWeight: 4, weakDegreeWeight: 2, maxDegreeWeightRatio: 3 };
    const allWeak = history(...degrees.map((degree) => attempts(exercise, degree, wrong(5))));
    expect(weightsOf(allWeak, path(settings))).toEqual({ [D.one]: 2, [D.three]: 6, [D.five]: 2 });
  });
});
