import { describe, expect, it } from "vitest";
import {
  SessionHistory,
  builtInNoteSet,
  chooseBlockExercise,
  defaultPlannerSettings,
  emptyCurriculumProgress,
  exerciseChoices,
  exerciseIdentityOf,
  seededRandomSource,
} from "../src/core";
import type { Attempt, Course, CurriculumProgress, Exercise, ExerciseChoice, KeyContext, SessionRecord } from "../src/core";

function identifyExercise(id: string, difficulty: number, noteSetID: string, context: KeyContext = "cadence"): Exercise {
  const tones = builtInNoteSet(noteSetID)!;
  return { id, type: "dictation", params: { tones, context, length: 1, cadenceFrequency: "every", range: "oneOctave" }, difficulty, core: id === "easy" };
}

const easy = identifyExercise("easy", 1, "doMiSol");
const medium = identifyExercise("medium", 2, "doMiSol", "drone");
const hard = identifyExercise("hard", 3, "diatonic", "drone");
const harder = identifyExercise("harder", 4, "chromatic", "drone");

function courseOf(exercises: readonly Exercise[]): Course {
  return {
    id: "course",
    title: "Course",
    objective: "",
    tones: builtInNoteSet("chromatic")!,
    newTones: [],
    exercises,
    pass: { points: 1 },
  };
}

const course = courseOf([easy, medium, hard, harder]);
const now = new Date("2026-12-20T12:00:00.000Z");
const daysAgo = (days: number): string => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();

/** One-note attempts on do, right or wrong as `results` say. */
function attempts(exercise: Exercise, results: readonly boolean[]): Attempt[] {
  return results.map((correct) => ({
    exercise: exerciseIdentityOf(exercise),
    type: "dictation",
    difficulty: exercise.difficulty,
    key: 0,
    given: [],
    expected: [{ degree: 0, octave: 0 }],
    answered: [correct ? 0 : 7],
    replays: 0,
    seconds: 1,
  }));
}

function session(sessionAttempts: Attempt[], endedAt = daysAgo(1)): SessionRecord {
  return {
    version: 2,
    id: crypto.randomUUID(),
    startedAt: endedAt,
    endedAt,
    exercise: sessionAttempts[0]?.exercise ?? "",
    settings: {
      noteSet: { id: "doMiSol", title: "Do, Mi, Sol", notes: [] },
      context: "cadence",
      cadenceFrequency: "every",
      keyboardRange: "oneOctave",
      playKeyArpeggio: false,
    },
    attempts: sessionAttempts,
    endedEarly: false,
  };
}

const results = (right: number, wrong: number): boolean[] => [...Array(right).fill(true), ...Array(wrong).fill(false)];

function mastered(...entries: [Exercise, string][]): CurriculumProgress {
  return { passedCourseIDs: [], masteredExercises: Object.fromEntries(entries.map(([exercise, at]) => [exerciseIdentityOf(exercise), at])) };
}

function choicesFor(progress: CurriculumProgress = emptyCurriculumProgress, records: SessionRecord[] = [], target = course) {
  return exerciseChoices(target, progress, new SessionHistory(records), now, defaultPlannerSettings);
}

const statusesOf = (choices: ExerciseChoice[]) => choices.map(({ status, weight }) => [status, weight]);

describe("exerciseChoices", () => {
  it("weighs the lowest unmastered difficulty as the frontier, up to two steps above as stretch and further as too hard", () => {
    expect(statusesOf(choicesFor())).toEqual([["frontier", 4], ["stretch", 1], ["stretch", 1], ["tooHard", 0]]);
  });

  it("makes every exercise at the lowest unmastered difficulty a frontier", () => {
    const other = identifyExercise("other", 1, "diatonic");
    expect(statusesOf(choicesFor(emptyCurriculumProgress, [], courseOf([easy, other, medium])))).toEqual([
      ["frontier", 4],
      ["frontier", 4],
      ["stretch", 1],
    ]);
  });

  it("moves the frontier up once the easier exercise is mastered, weighing a recently practised one 0.5", () => {
    const choices = choicesFor(mastered([easy, daysAgo(1)]));
    expect(statusesOf(choices)).toEqual([["masteredRecent", 0.5], ["frontier", 4], ["stretch", 1], ["stretch", 1]]);
  });

  it("weighs a mastered exercise last practised 3 or more days ago 1, for spaced review", () => {
    expect(choicesFor(mastered([easy, daysAgo(3)]))[0]).toMatchObject({ status: "masteredStale", weight: 1 });
    expect(choicesFor(mastered([easy, daysAgo(2.9)]))[0]).toMatchObject({ status: "masteredRecent", weight: 0.5 });
  });

  it("counts the latest session with an attempt as the last practice, after the mastery date", () => {
    const progress = mastered([easy, daysAgo(10)]);
    expect(choicesFor(progress, [session(attempts(easy, results(5, 0)), daysAgo(1))])[0].status).toBe("masteredRecent");
    expect(choicesFor(progress, [session(attempts(medium, results(5, 0)), daysAgo(1))])[0].status).toBe("masteredStale");
  });

  it("weighs a mastered exercise below 70% over its last 20 attempts 2, as needing review", () => {
    const progress = mastered([easy, daysAgo(1)]);
    const slipping = [session(attempts(easy, results(13, 7)))];
    expect(choicesFor(progress, slipping)[0]).toMatchObject({ status: "needsReview", weight: 2 });
    const tooFew = [session(attempts(easy, results(12, 7)))];
    expect(choicesFor(progress, tooFew)[0].status).toBe("masteredRecent");
  });

  it("has no frontier with every exercise mastered", () => {
    const progress = mastered([easy, daysAgo(1)], [medium, daysAgo(1)], [hard, daysAgo(5)], [harder, daysAgo(5)]);
    expect(statusesOf(choicesFor(progress))).toEqual([
      ["masteredRecent", 0.5],
      ["masteredRecent", 0.5],
      ["masteredStale", 1],
      ["masteredStale", 1],
    ]);
  });

  it("drops a stretch exercise to 0.5 when fewer than half of its last 10 attempts are right", () => {
    expect(choicesFor(emptyCurriculumProgress, [session(attempts(medium, results(4, 6)))])[1]).toMatchObject({ status: "stretch", weight: 0.5 });
    expect(choicesFor(emptyCurriculumProgress, [session(attempts(medium, results(5, 5)))])[1].weight).toBe(1);
  });

  it("doesn't judge a stretch exercise as struggling before it has 10 attempts", () => {
    expect(choicesFor(emptyCurriculumProgress, [session(attempts(medium, results(0, 9)))])[1].weight).toBe(1);
  });

  it("judges struggling on the last 10 attempts only", () => {
    const records = [session(attempts(medium, [...results(0, 10), ...results(10, 0)]))];
    expect(choicesFor(emptyCurriculumProgress, records)[1].weight).toBe(1);
  });

  it("stops the struggling weight once the frontier is mastered", () => {
    const records = [session(attempts(medium, results(0, 10)))];
    expect(choicesFor(mastered([easy, daysAgo(1)]), records)[1]).toMatchObject({ status: "frontier", weight: 4 });
  });

  it("takes the weights from the curriculum's planner settings", () => {
    const settings = { ...defaultPlannerSettings, statusWeights: { ...defaultPlannerSettings.statusWeights, frontier: 3, stretch: 2 } };
    const choices = exerciseChoices(course, emptyCurriculumProgress, new SessionHistory(), now, settings);
    expect(choices.map(({ weight }) => weight)).toEqual([3, 2, 2, 0]);
  });
});

describe("chooseBlockExercise", () => {
  const choice = (exercise: Exercise, weight: number): ExerciseChoice => ({ exercise, status: "frontier", weight });
  const neverCalled = (): number => {
    throw new Error("drew a random number");
  };

  it("picks by weight", () => {
    const choices = [choice(easy, 4), choice(medium, 1)];
    const random = seededRandomSource(5n);
    const picks = Array.from({ length: 5_000 }, () => chooseBlockExercise(choices, undefined, random).exercise);
    expect(Math.abs(picks.filter((exercise) => exercise === easy).length / picks.length - 0.8)).toBeLessThan(0.02);
  });

  it("never picks an exercise with weight 0", () => {
    const choices = [choice(easy, 4), choice(medium, 0), choice(hard, 1)];
    const random = seededRandomSource(6n);
    for (let index = 0; index < 500; index++) expect(chooseBlockExercise(choices, undefined, random).exercise).not.toBe(medium);
  });

  it("halves the previous block's exercise's weight while another has weight", () => {
    const choices = [choice(easy, 4), choice(medium, 1)];
    const random = seededRandomSource(8n);
    const picks = Array.from({ length: 10_000 }, () => chooseBlockExercise(choices, "easy", random).exercise);
    expect(Math.abs(picks.filter((exercise) => exercise === medium).length / picks.length - 1 / 3)).toBeLessThan(0.02);
  });

  it("picks the previous block's exercise again when it is the only one with weight", () => {
    expect(chooseBlockExercise([choice(easy, 4), choice(medium, 0)], "easy", neverCalled).exercise).toBe(easy);
  });

  it("draws no random number when a single exercise is left", () => {
    expect(chooseBlockExercise([choice(easy, 0.5)], undefined, neverCalled).exercise).toBe(easy);
    expect(chooseBlockExercise([choice(easy, 4), choice(medium, 0)], "medium", neverCalled).exercise).toBe(easy);
  });

  it("falls back to the first exercise when none has weight", () => {
    expect(chooseBlockExercise([choice(easy, 0), choice(medium, 0)], undefined, neverCalled).exercise).toBe(easy);
  });
});
