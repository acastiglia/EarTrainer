import { describe, expect, it } from "vitest";
import {
  ScaleDegree as D,
  SessionHistory,
  coreExercises,
  lessonPassFraction,
  focusExercise,
  emptyCourseProgress,
  exerciseIdentityOf,
  fixedUtcOffset,
  isPassRuleMet,
  makeNoteSet,
  masteryFraction,
  masteryProgress,
  masteryRule,
  needsReview,
  newDegrees,
  parseCourseProgress,
  recordHistoryProgress,
  recordSessionProgress,
  scaleDegrees,
  suggestedLesson,
} from "../src/core";
import type { Attempt, Lesson, Course, CourseProgress, Exercise, PresetNote, ScaleDegree, SessionRecord } from "../src/core";
import { lessonSessionRecord } from "./app/fakes";

const lessons = scaleDegrees.lessons;
const doSol = lessons[0];
const utc = fixedUtcOffset(0);
const exerciseOf = (lesson: Lesson): Exercise => coreExercises(lesson)[0];
const identityOf = (lesson: Lesson): string => exerciseIdentityOf(exerciseOf(lesson));

const time = (day: number, hour = 9): string =>
  `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00.000Z`;

/** A session of the lesson with `count` answers cycling through its notes, the first `wrong` of them wrong. */
const session = (id: string, lesson: Lesson, day: number, count = 15, wrong = 0, hour = 9): SessionRecord =>
  lessonSessionRecord(id, lesson, time(day, hour), count, wrong);

const mastery = (records: SessionRecord[], lesson: Lesson = doSol, offset = utc) =>
  masteryProgress(exerciseOf(lesson), new SessionHistory(records), offset);

const note = (degree: ScaleDegree, octave = 0): PresetNote => ({ degree, octave });

function attempt(exercise: string, expected: PresetNote[], answered: ScaleDegree[]): Attempt {
  return { exercise, type: "dictation", difficulty: 1, key: 0, given: [], expected, answered, replays: 0, seconds: 1 };
}

function sessionOf(id: string, day: number, attempts: Attempt[]): SessionRecord {
  return { ...session(id, doSol, day), attempts };
}

describe("new degrees", () => {
  it("weights a degree as new only when all of its notes are new", () => {
    expect(newDegrees(lessons[0])).toEqual([D.one, D.five]);
    expect(newDegrees(lessons[1])).toEqual([D.three]);
    // Upper do is new in lesson 3, but do is not.
    expect(lessons[2].newTones.map(({ degree }) => degree)).toEqual([D.one]);
    expect(newDegrees(lessons[2])).toEqual([]);
  });
});

describe("mastery", () => {
  it("meets nothing without attempts", () => {
    const result = mastery([]);
    expect(result.attempts).toBe(0);
    expect(result.overallAccuracy).toBeUndefined();
    expect(result.weakestDegree).toEqual({ degree: D.one, correct: 0, answers: 0, isMet: false });
    expect(result.isMet).toBe(false);
  });

  it("is met by thirty good attempts on two days", () => {
    const result = mastery([session("a", doSol, 1), session("b", doSol, 2)]);
    expect(result).toMatchObject({ attempts: 30, overallAccuracy: 1, days: 2, isMet: true });
  });

  it("needs thirty attempts", () => {
    const result = mastery([session("a", doSol, 1), session("b", doSol, 2, 14)]);
    expect(result.hasEnoughAttempts).toBe(false);
    expect(result.isMet).toBe(false);
  });

  it("counts every attempt, however short its session", () => {
    const records = [1, 2, 3, 4, 5, 6].map((day) => session(`s${day}`, doSol, day, 5));
    expect(mastery(records).isMet).toBe(true);
  });

  it("judges only the latest thirty attempts", () => {
    const records = [session("weak", doSol, 1, 30, 30), session("a", doSol, 2), session("b", doSol, 3)];
    expect(mastery(records)).toMatchObject({ attempts: 30, overallAccuracy: 1, isMet: true });
  });

  it("counts the overall threshold as met when reached exactly, in whole percents", () => {
    const rule = { ...masteryRule, attempts: 20 };
    const history = new SessionHistory([session("a", doSol, 1, 10, 3), session("b", doSol, 2, 10)]);
    const met = masteryProgress(exerciseOf(doSol), history, utc, rule);
    expect(met.overallAccuracy).toBe(0.85);
    expect(met.isOverallMet).toBe(true);
    const short = mastery([session("a", doSol, 1, 15, 5), session("b", doSol, 2)]);
    expect(short.overallAccuracy).toBeCloseTo(25 / 30);
    expect(short.isOverallMet).toBe(false);
  });

  it("counts calendar days at the learner's offset", () => {
    const records = [
      lessonSessionRecord("a", doSol, "2026-12-01T23:30:00.000Z", 15),
      lessonSessionRecord("b", doSol, "2026-12-02T00:30:00Z", 15),
    ];
    expect(mastery(records).days).toBe(2);
    expect(mastery(records, doSol, fixedUtcOffset(120)).days).toBe(1);
    expect(mastery(records, doSol, fixedUtcOffset(-120)).days).toBe(1);
  });

  it("counts only the days of attempts in the window", () => {
    const records = [session("a", doSol, 1, 20), session("b", doSol, 2, 30)];
    expect(mastery(records).days).toBe(1);
  });

  it("adds no day for an unreadable time", () => {
    const unreadable = lessonSessionRecord("x", doSol, "yesterday", 15);
    expect(mastery([session("a", doSol, 1), unreadable]).days).toBe(1);
  });

  it("judges a degree with few notes in the window on its last five, looking back past the window", () => {
    const identity = identityOf(doSol);
    const earlier = sessionOf("earlier", 1, [
      attempt(identity, [note(D.five)], [D.one]),
      attempt(identity, [note(D.five)], [D.five]),
    ]);
    const recent = sessionOf("recent", 2, [
      ...Array.from({ length: 27 }, () => attempt(identity, [note(D.one)], [D.one])),
      ...Array.from({ length: 3 }, () => attempt(identity, [note(D.five)], [D.five])),
    ]);
    const result = mastery([earlier, recent]);
    expect(result.degrees[1]).toEqual({ degree: D.five, correct: 4, answers: 5, accuracy: 0.8, isMet: true });
  });

  it("doesn't meet a degree with fewer than five notes in all, and calls it the weakest", () => {
    const identity = identityOf(doSol);
    const attempts = [
      ...Array.from({ length: 26 }, () => attempt(identity, [note(D.one)], [D.one])),
      ...Array.from({ length: 4 }, () => attempt(identity, [note(D.five)], [D.five])),
    ];
    const result = mastery([sessionOf("a", 1, attempts.slice(0, 15)), sessionOf("b", 2, attempts.slice(15))]);
    expect(result.weakestDegree).toEqual({ degree: D.five, correct: 4, answers: 4, accuracy: 1, isMet: false });
    expect(result.isMet).toBe(false);
  });

  it("counts each note of a multi-note item toward the overall accuracy and its degree", () => {
    const identity = identityOf(doSol);
    const result = mastery([sessionOf("a", 1, [attempt(identity, [note(D.one), note(D.five)], [D.one, D.one])])]);
    expect(result.overallAccuracy).toBe(0.5);
    expect(result.degrees.map(({ correct, answers }) => [correct, answers])).toEqual([
      [1, 1],
      [0, 1],
    ]);
  });

  /** Thirty melodies of do, sol, do over two days, with one note missed in each of the first melodies. */
  function melodiesWithMisses(doMisses: number, solMisses: number): SessionRecord[] {
    const identity = identityOf(doSol);
    const melody = [note(D.one), note(D.five), note(D.one)];
    const attempts = Array.from({ length: 30 }, (_, index) => {
      const answered = melody.map(({ degree }) => degree);
      if (index < doMisses) answered[0] = D.five;
      else if (index < doMisses + solMisses) answered[1] = D.one;
      return attempt(identity, melody, answered);
    });
    return [sessionOf("a", 1, attempts.slice(0, 15)), sessionOf("b", 2, attempts.slice(15))];
  }

  it("is met with 85% of notes right, though far fewer melodies are fully right", () => {
    const result = mastery(melodiesWithMisses(7, 6));
    expect(result.overallAccuracy).toBeCloseTo(77 / 90);
    expect(result).toMatchObject({ isOverallMet: true, isEveryDegreeMet: true, isMet: true });
  });

  it("isn't met with fewer than 85% of notes right", () => {
    expect(mastery(melodiesWithMisses(8, 6))).toMatchObject({ isOverallMet: false, isEveryDegreeMet: true, isMet: false });
  });

  it("isn't met with one degree under 80%, though enough notes are right overall", () => {
    expect(mastery(melodiesWithMisses(6, 7))).toMatchObject({ isOverallMet: true, isEveryDegreeMet: false, isMet: false });
  });

  it("ignores attempts of other exercises", () => {
    const records = [session("a", lessons[1], 1), session("b", lessons[1], 2)];
    expect(mastery(records, lessons[1]).isMet).toBe(true);
    expect(mastery(records).attempts).toBe(0);
  });
});

describe("needs review", () => {
  const mastered = (lesson: Lesson): CourseProgress => ({
    passedLessonIDs: [],
    masteredExercises: { [identityOf(lesson)]: time(1) },
  });

  it("marks a mastered exercise below 70% over its last twenty attempts", () => {
    const history = new SessionHistory([session("a", doSol, 1, 30), session("b", doSol, 2, 20, 7)]);
    expect(needsReview(mastered(doSol), exerciseOf(doSol), history)).toBe(true);
  });

  it("doesn't mark one at 70% exactly", () => {
    const history = new SessionHistory([session("a", doSol, 1, 30), session("b", doSol, 2, 20, 6)]);
    expect(needsReview(mastered(doSol), exerciseOf(doSol), history)).toBe(false);
  });

  /** Twenty three-note melodies, the first `full` of them fully right and the rest with two notes right. */
  function melodies(full: number): SessionHistory {
    const melody = [note(D.one), note(D.five), note(D.one)];
    const attempts = Array.from({ length: 20 }, (_, index) =>
      attempt(identityOf(doSol), melody, [D.one, D.five, index < full ? D.one : D.five]),
    );
    return new SessionHistory([sessionOf("a", 2, attempts)]);
  }

  it("judges melodies on their notes, not on how many are fully right", () => {
    expect(needsReview(mastered(doSol), exerciseOf(doSol), melodies(2))).toBe(false);
    expect(needsReview(mastered(doSol), exerciseOf(doSol), melodies(1))).toBe(true);
  });

  it("doesn't judge fewer than twenty attempts", () => {
    const history = new SessionHistory([session("a", doSol, 2, 19, 19)]);
    expect(needsReview(mastered(doSol), exerciseOf(doSol), history)).toBe(false);
  });

  it("doesn't mark an exercise that isn't mastered", () => {
    const history = new SessionHistory([session("a", doSol, 2, 20, 20)]);
    expect(needsReview(emptyCourseProgress, exerciseOf(doSol), history)).toBe(false);
  });
});

describe("passing a lesson", () => {
  const tones = makeNoteSet("doMiSol", "Do, Mi, Sol", [note(D.one), note(D.three), note(D.five)])!;
  const exercise = (id: string, context: "cadence" | "drone", difficulty: number, core: boolean): Exercise => ({
    id,
    type: "dictation",
    params: { tones, context, length: 1, cadenceFrequency: "every", range: "oneOctave" },
    difficulty,
    core,
  });
  const cadence = exercise("cadence", "cadence", 1, true);
  const drone = exercise("drone", "drone", 2, false);
  const lesson: Lesson = { id: "c", title: "C", objective: "", tones, newTones: [], exercises: [cadence, drone], pass: { points: 3 } };
  const progressWith = (...exercises: Exercise[]): CourseProgress => ({
    passedLessonIDs: [],
    masteredExercises: Object.fromEntries(exercises.map((mastered) => [exerciseIdentityOf(mastered), time(1)])),
  });

  it("needs every core exercise mastered and enough points", () => {
    expect(isPassRuleMet(progressWith(cadence, drone), lesson)).toBe(true);
    expect(isPassRuleMet(progressWith(cadence), lesson)).toBe(false);
    expect(isPassRuleMet(progressWith(drone), { ...lesson, pass: { points: 2 } })).toBe(false);
    expect(isPassRuleMet(progressWith(cadence), { ...lesson, pass: { points: 1 } })).toBe(true);
  });

  it("suggests the first lesson not yet passed", () => {
    expect(suggestedLesson(emptyCourseProgress, scaleDegrees)).toBe(lessons[0]);
    expect(suggestedLesson({ passedLessonIDs: ["scaleDegrees.1", "scaleDegrees.3"], masteredExercises: {} }, scaleDegrees)).toBe(lessons[1]);
    expect(suggestedLesson({ passedLessonIDs: lessons.map(({ id }) => id), masteredExercises: {} }, scaleDegrees)).toBeUndefined();
  });
});

describe("recording a session's progress", () => {
  const record = (progress: CourseProgress, records: SessionRecord[], course: Course = scaleDegrees) =>
    recordSessionProgress(progress, course, records.at(-1)!, new SessionHistory(records), utc);
  const passing = (lesson: Lesson): SessionRecord[] => [session(`${lesson.id}-a`, lesson, 1, 60), session(`${lesson.id}-b`, lesson, 2)];

  it("masters the exercise at the session's end and passes its lesson", () => {
    const { progress, passedLessons } = record(emptyCourseProgress, passing(doSol));
    expect(passedLessons).toEqual([doSol]);
    expect(progress).toEqual({ passedLessonIDs: [doSol.id], masteredExercises: { [identityOf(doSol)]: time(2) } });
  });

  it("passes nothing while mastery isn't met", () => {
    const { progress, passedLessons } = record(emptyCourseProgress, [session("a", doSol, 1, 30)]);
    expect(passedLessons).toEqual([]);
    expect(progress).toEqual(emptyCourseProgress);
  });

  it("masters the exercises with tones it includes and no higher difficulty, passing their lessons", () => {
    const { progress, passedLessons } = record(emptyCourseProgress, passing(lessons[5]));
    expect(passedLessons).toEqual(lessons.slice(0, 6));
    expect(Object.keys(progress.masteredExercises)).toEqual(lessons.slice(0, 6).map(identityOf));
  });

  it("doesn't master an included exercise of higher difficulty", () => {
    const tones = makeNoteSet("t", "T", [note(D.one), note(D.five)])!;
    const params = { tones, context: "cadence", length: 1, cadenceFrequency: "every", range: "oneOctave" } as const;
    const easy: Lesson = { ...doSol, id: "easy", exercises: [{ ...exerciseOf(doSol), difficulty: 1 }] };
    const hard: Lesson = { ...doSol, id: "hard", tones, exercises: [{ id: "x", type: "dictation", params, difficulty: 2, core: true }] };
    const course = { ...scaleDegrees, lessons: [hard, lessons[1]], units: [] };
    expect(record(emptyCourseProgress, passing(lessons[1]), course).passedLessons).toEqual([lessons[1]]);
    expect(record(emptyCourseProgress, passing(lessons[1]), { ...course, lessons: [easy, lessons[1]] }).passedLessons).toEqual([
      easy,
      lessons[1],
    ]);
  });

  it("doesn't master an exercise with other parameters, such as a drone", () => {
    const { passedLessons } = record(emptyCourseProgress, passing(lessons[11]));
    expect(passedLessons).toEqual([lessons[0], lessons[1], lessons[11]]);
  });

  it("checks only the exercises practised in the session", () => {
    const records = [...passing(doSol), session("other", lessons[1], 3, 3)];
    expect(record(emptyCourseProgress, records).passedLessons).toEqual([]);
  });

  it("keeps mastered exercises and passed lessons, once each", () => {
    const earlier = { passedLessonIDs: [doSol.id], masteredExercises: { [identityOf(doSol)]: time(1) } };
    const weak = [session("a", doSol, 1, 15, 15), session("b", doSol, 2, 15, 15)];
    expect(record(earlier, weak)).toEqual({ progress: earlier, passedLessons: [], masteredExercises: [] });
    const { progress } = record(earlier, passing(lessons[1]));
    expect(progress).toEqual({
      passedLessonIDs: [doSol.id, lessons[1].id],
      masteredExercises: { [identityOf(doSol)]: time(1), [identityOf(lessons[1])]: time(2) },
    });
  });

  it("passes a lesson whose rule an earlier mastery already meets", () => {
    const earlier = { passedLessonIDs: [], masteredExercises: { [identityOf(doSol)]: time(1) } };
    expect(record(earlier, [session("a", lessons[1], 1, 1)]).passedLessons).toEqual([doSol]);
  });

  it("parses stored progress", () => {
    const progress = { passedLessonIDs: ["scaleDegrees.2"], masteredExercises: { a: time(1) } };
    expect(parseCourseProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
    expect(parseCourseProgress(null)).toBeUndefined();
    expect(parseCourseProgress({ passedLessonIDs: [], masteredExercises: [] })).toBeUndefined();
  });
});

describe("checking the whole history", () => {
  const check = (progress: CourseProgress, records: SessionRecord[]) =>
    recordHistoryProgress(progress, scaleDegrees, new SessionHistory(records), utc);
  const passing = [session("a", doSol, 1, 60), session("b", doSol, 2)];

  it("masters every exercise that meets the rule, at the end of its latest session, and passes its lesson", () => {
    const { progress, passedLessons, masteredExercises } = check(emptyCourseProgress, [...passing, session("other", lessons[1], 3, 3)]);
    expect(passedLessons).toEqual([doSol]);
    expect(masteredExercises).toEqual([exerciseOf(doSol)]);
    expect(progress).toEqual({ passedLessonIDs: [doSol.id], masteredExercises: { [identityOf(doSol)]: time(2) } });
  });

  it("masters included exercises too, when the exercise that includes them was last practised", () => {
    const { progress } = check(emptyCourseProgress, [
      session("early", doSol, 1, 3),
      session("a", lessons[1], 2, 60),
      session("b", lessons[1], 3),
    ]);
    expect(progress).toEqual({
      passedLessonIDs: [doSol.id, lessons[1].id],
      masteredExercises: { [identityOf(doSol)]: time(3), [identityOf(lessons[1])]: time(3) },
    });
  });

  it("changes nothing when the history doesn't meet the rule", () => {
    for (const records of [[], [session("a", doSol, 1, 60)], [session("a", doSol, 1), session("b", doSol, 2, 15, 8)]]) {
      expect(check(emptyCourseProgress, records)).toEqual({ progress: emptyCourseProgress, passedLessons: [], masteredExercises: [] });
    }
  });

  it("keeps earlier mastery and its time, whatever the history", () => {
    const earlier = { passedLessonIDs: [doSol.id], masteredExercises: { [identityOf(doSol)]: time(1) } };
    const weak = [session("a", doSol, 1, 15, 15), session("b", doSol, 2, 15, 15)];
    for (const records of [[], weak, passing]) expect(check(earlier, records).progress).toEqual(earlier);
  });
});

describe("mastery fraction", () => {
  it("is 0 with nothing practised", () => {
    expect(masteryFraction(mastery([]))).toBe(0);
  });

  it("gives an equal part to answers, accuracy, degrees met and days", () => {
    // Half the answers, all right, so both degrees are met, on one of two days.
    expect(masteryFraction(mastery([session("a", doSol, 1)]))).toBeCloseTo((0.5 + 0.5 + 1 + 0.5) / 4);
  });

  it("counts accuracy only as far as there are answers behind it", () => {
    const one = mastery([session("a", doSol, 1, 1)]);
    expect(masteryFraction(one)).toBeCloseTo((1 / 30 + 1 / 30 + 0 + 0.5) / 4);
  });

  it("is 1 once mastered, and never looks full before", () => {
    expect(masteryFraction(mastery([session("a", doSol, 1), session("b", doSol, 2)]))).toBe(1);
    expect(masteryFraction(mastery([session("a", doSol, 1, 30)]))).toBeLessThanOrEqual(0.95);
    const almost = { ...mastery([session("a", doSol, 1), session("b", doSol, 2)]), isMet: false };
    expect(masteryFraction(almost)).toBe(0.95);
  });
});

describe("lesson pass fraction", () => {
  const lesson = scaleDegrees.lessons[4];
  const [core, , melody] = lesson.exercises;
  const progressWith = (...exercises: Exercise[]): CourseProgress => ({
    passedLessonIDs: [],
    masteredExercises: Object.fromEntries(exercises.map((mastered) => [exerciseIdentityOf(mastered), time(1)])),
  });
  const half = () => 0.5;

  it("is 0 with nothing practised", () => {
    expect(lessonPassFraction(emptyCourseProgress, lesson, () => 0)).toBe(0);
  });

  it("is 1 for a passed lesson", () => {
    expect(lessonPassFraction({ passedLessonIDs: [lesson.id], masteredExercises: {} }, lesson, () => 0)).toBe(1);
  });

  it("counts part of the focus exercise's points", () => {
    expect(focusExercise(emptyCourseProgress, lesson)).toBe(core);
    expect(lessonPassFraction(emptyCourseProgress, lesson, half)).toBeCloseTo((0.5 * core.difficulty) / lesson.pass.points);
  });

  it("waits on the core exercise even with a melody's points mastered", () => {
    expect(melody.difficulty).toBeGreaterThanOrEqual(lesson.pass.points);
    expect(lessonPassFraction(progressWith(melody), lesson, half)).toBe(0.5);
  });

  it("never looks full while the lesson isn't passed", () => {
    expect(lessonPassFraction(progressWith(core, melody), lesson, half)).toBe(0.95);
  });
});
