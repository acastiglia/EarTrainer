import { describe, expect, it } from "vitest";
import {
  SessionHistory,
  builtInNoteSet,
  chooseExercise,
  defaultPlannerSettings,
  emptyCourseProgress,
  exerciseChoices,
  exerciseIdentityOf,
  seededRandomSource,
} from "../src/core";
import type { Attempt, Lesson, CourseProgress, Exercise, ExerciseChoice, KeyContext, SessionRecord } from "../src/core";

function identifyExercise(id: string, difficulty: number, noteSetID: string, context: KeyContext = "cadence", length = 1): Exercise {
  const tones = builtInNoteSet(noteSetID)!;
  return { id, type: "dictation", params: { tones, context, length, cadenceFrequency: "every", range: "oneOctave" }, difficulty, core: id === "easy" };
}

const easy = identifyExercise("easy", 1, "doMiSol");
const medium = identifyExercise("medium", 2, "doMiSol", "drone");
const hard = identifyExercise("hard", 3, "diatonic", "drone");
const harder = identifyExercise("harder", 4, "chromatic", "drone");

function lessonOf(exercises: readonly Exercise[]): Lesson {
  return {
    id: "lesson",
    title: "Lesson",
    objective: "",
    tones: builtInNoteSet("chromatic")!,
    newTones: [],
    exercises,
    pass: { points: 1 },
  };
}

const lesson = lessonOf([easy, medium, hard, harder]);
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

function mastered(...entries: [Exercise, string][]): CourseProgress {
  return { passedLessonIDs: [], masteredExercises: Object.fromEntries(entries.map(([exercise, at]) => [exerciseIdentityOf(exercise), at])) };
}

function choicesFor(progress: CourseProgress = emptyCourseProgress, records: SessionRecord[] = [], target = lesson) {
  return exerciseChoices(target, progress, new SessionHistory(records), now, defaultPlannerSettings);
}

const statusesOf = (choices: ExerciseChoice[]) => choices.map(({ status, weight }) => [status, weight]);

describe("exerciseChoices", () => {
  it("weighs the lowest unmastered difficulty as the frontier, up to two steps above as stretch and further as too hard", () => {
    expect(statusesOf(choicesFor())).toEqual([["frontier", 4], ["stretch", 1], ["stretch", 1], ["tooHard", 0]]);
  });

  it("makes every exercise at the lowest unmastered difficulty a frontier", () => {
    const other = identifyExercise("other", 1, "diatonic");
    expect(statusesOf(choicesFor(emptyCourseProgress, [], lessonOf([easy, other, medium])))).toEqual([
      ["frontier", 4],
      ["frontier", 4],
      ["stretch", 1],
    ]);
  });

  it("moves the frontier up once the easier exercise is mastered", () => {
    const choices = choicesFor(mastered([easy, daysAgo(1)]));
    expect(statusesOf(choices)).toEqual([["masteredRecent", 3], ["frontier", 4], ["stretch", 1], ["stretch", 1]]);
  });

  it("weighs a mastered one-note exercise at least 3 while another exercise is unmastered, whatever its status", () => {
    expect(choicesFor(mastered([easy, daysAgo(1)]))[0]).toMatchObject({ status: "masteredRecent", weight: 3 });
    expect(choicesFor(mastered([easy, daysAgo(3)]))[0]).toMatchObject({ status: "masteredStale", weight: 3 });
    const slipping = [session(attempts(easy, results(13, 7)))];
    expect(choicesFor(mastered([easy, daysAgo(1)]), slipping)[0]).toMatchObject({ status: "needsReview", weight: 3 });
  });

  it("keeps a heavier status weight for a mastered one-note exercise", () => {
    const settings = { ...defaultPlannerSettings, statusWeights: { ...defaultPlannerSettings.statusWeights, masteredRecent: 5 } };
    const choices = exerciseChoices(lesson, mastered([easy, daysAgo(1)]), new SessionHistory(), now, settings);
    expect(choices[0].weight).toBe(5);
  });

  it("leaves an unmastered one-note exercise at its status weight", () => {
    expect(choicesFor(mastered([easy, daysAgo(1)]))[2]).toMatchObject({ status: "stretch", weight: 1 });
  });

  const melody = identifyExercise("melody", 1, "diatonic", "cadence", 3);

  it("weighs a mastered melody by its status alone", () => {
    const target = lessonOf([melody, medium]);
    expect(choicesFor(mastered([melody, daysAgo(1)]), [], target)[0]).toMatchObject({ status: "masteredRecent", weight: 0.5 });
    expect(choicesFor(mastered([melody, daysAgo(5)]), [], target)[0]).toMatchObject({ status: "masteredStale", weight: 1 });
    const slipping = [session(attempts(melody, results(13, 7)))];
    expect(choicesFor(mastered([melody, daysAgo(1)]), slipping, target)[0]).toMatchObject({ status: "needsReview", weight: 2 });
  });

  it("counts a mastered exercise last practised 3 or more days ago as stale, for spaced review", () => {
    expect(choicesFor(mastered([easy, daysAgo(3)]))[0].status).toBe("masteredStale");
    expect(choicesFor(mastered([easy, daysAgo(2.9)]))[0].status).toBe("masteredRecent");
  });

  it("counts the latest session with an attempt as the last practice, after the mastery date", () => {
    const progress = mastered([easy, daysAgo(10)]);
    expect(choicesFor(progress, [session(attempts(easy, results(5, 0)), daysAgo(1))])[0].status).toBe("masteredRecent");
    expect(choicesFor(progress, [session(attempts(medium, results(5, 0)), daysAgo(1))])[0].status).toBe("masteredStale");
  });

  it("counts a mastered exercise below 70% over its last 20 attempts as needing review", () => {
    const progress = mastered([easy, daysAgo(1)]);
    const slipping = [session(attempts(easy, results(13, 7)))];
    expect(choicesFor(progress, slipping)[0]).toMatchObject({ status: "needsReview" });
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

  it("drops a stretch exercise to 0.5 when fewer than 70% of the notes in its last 10 attempts are right", () => {
    expect(choicesFor(emptyCourseProgress, [session(attempts(medium, results(6, 4)))])[1]).toMatchObject({ status: "stretch", weight: 0.5 });
    expect(choicesFor(emptyCourseProgress, [session(attempts(medium, results(7, 3)))])[1].weight).toBe(1);
  });

  it("judges a stretch melody on its notes, not on how many are fully right", () => {
    /** Ten three-note melodies with two notes right each, but for the first `full`. */
    const melodies = (full: number): Attempt[] =>
      attempts(medium, results(10, 0)).map((attempt, index) => ({
        ...attempt,
        expected: Array.from({ length: 3 }, () => ({ degree: 0, octave: 0 })),
        answered: [0, 0, index < full ? 0 : 7],
      }));
    expect(choicesFor(emptyCourseProgress, [session(melodies(1))])[1].weight).toBe(1);
    expect(choicesFor(emptyCourseProgress, [session(melodies(0))])[1].weight).toBe(0.5);
  });

  it("doesn't judge a stretch exercise as struggling before it has 10 attempts", () => {
    expect(choicesFor(emptyCourseProgress, [session(attempts(medium, results(0, 9)))])[1].weight).toBe(1);
  });

  it("judges struggling on the last 10 attempts only", () => {
    const records = [session(attempts(medium, [...results(0, 10), ...results(10, 0)]))];
    expect(choicesFor(emptyCourseProgress, records)[1].weight).toBe(1);
  });

  it("stops the struggling weight once the frontier is mastered", () => {
    const records = [session(attempts(medium, results(0, 10)))];
    expect(choicesFor(mastered([easy, daysAgo(1)]), records)[1]).toMatchObject({ status: "frontier", weight: 4 });
  });

  it("takes the weights from the course's planner settings", () => {
    const settings = { ...defaultPlannerSettings, statusWeights: { ...defaultPlannerSettings.statusWeights, frontier: 3, stretch: 2 } };
    const choices = exerciseChoices(lesson, emptyCourseProgress, new SessionHistory(), now, settings);
    expect(choices.map(({ weight }) => weight)).toEqual([3, 2, 2, 0]);
  });
});

describe("chooseExercise", () => {
  const choice = (exercise: Exercise, weight: number): ExerciseChoice => ({ exercise, status: "frontier", weight });
  const cadenceToo = identifyExercise("cadenceToo", 2, "diatonic");
  const neverCalled = (): number => {
    throw new Error("drew a random number");
  };
  const share = (picks: Exercise[], exercise: Exercise) => picks.filter((pick) => pick === exercise).length / picks.length;

  it("picks by weight at the start of a block", () => {
    const choices = [choice(easy, 4), choice(medium, 1)];
    const random = seededRandomSource(5n);
    const picks = Array.from({ length: 5_000 }, () => chooseExercise(choices, undefined, random).exercise);
    expect(Math.abs(share(picks, easy) - 0.8)).toBeLessThan(0.02);
  });

  it("never picks an exercise with weight 0", () => {
    const choices = [choice(easy, 4), choice(medium, 0), choice(hard, 1)];
    const random = seededRandomSource(6n);
    for (let index = 0; index < 500; index++) expect(chooseExercise(choices, undefined, random).exercise).not.toBe(medium);
  });

  it("within a block, picks by weight among the exercises in the block's context", () => {
    const choices = [choice(easy, 4), choice(cadenceToo, 1), choice(medium, 4), choice(hard, 1)];
    const random = seededRandomSource(8n);
    const afterCadence = Array.from({ length: 5_000 }, () => chooseExercise(choices, easy, random).exercise);
    expect(new Set(afterCadence)).toEqual(new Set([easy, cadenceToo]));
    expect(Math.abs(share(afterCadence, cadenceToo) - 0.2)).toBeLessThan(0.02);
    const afterDrone = Array.from({ length: 2_000 }, () => chooseExercise(choices, hard, random).exercise);
    expect(new Set(afterDrone)).toEqual(new Set([medium, hard]));
  });

  it("leaves the block's context only when nothing in it has weight", () => {
    expect(chooseExercise([choice(easy, 0), choice(medium, 4)], easy, neverCalled).exercise).toBe(medium);
    expect(chooseExercise([choice(easy, 0), choice(medium, 0)], medium, neverCalled).exercise).toBe(medium);
  });

  it("draws no random number when a single exercise is left", () => {
    expect(chooseExercise([choice(easy, 0.5)], undefined, neverCalled).exercise).toBe(easy);
    expect(chooseExercise([choice(easy, 4), choice(medium, 0)], undefined, neverCalled).exercise).toBe(easy);
    expect(chooseExercise([choice(easy, 4), choice(medium, 4)], medium, neverCalled).exercise).toBe(medium);
  });

  it("falls back to the first exercise when none has weight", () => {
    expect(chooseExercise([choice(easy, 0), choice(medium, 0)], undefined, neverCalled).exercise).toBe(easy);
  });
});
