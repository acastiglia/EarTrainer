import { describe, expect, it } from "vitest";
import {
  ScaleDegree as D,
  SessionHistory,
  coreExercises,
  coursePassFraction,
  focusExercise,
  emptyCurriculumProgress,
  exerciseIdentityOf,
  fixedUtcOffset,
  isPassRuleMet,
  makeNoteSet,
  masteryFraction,
  masteryProgress,
  masteryRule,
  needsReview,
  newDegrees,
  parseCurriculumProgress,
  recordHistoryProgress,
  recordSessionProgress,
  scaleDegrees,
  suggestedCourse,
} from "../src/core";
import type { Attempt, Course, Curriculum, CurriculumProgress, Exercise, PresetNote, ScaleDegree, SessionRecord } from "../src/core";
import { courseSessionRecord } from "./app/fakes";

const courses = scaleDegrees.courses;
const doSol = courses[0];
const utc = fixedUtcOffset(0);
const exerciseOf = (course: Course): Exercise => coreExercises(course)[0];
const identityOf = (course: Course): string => exerciseIdentityOf(exerciseOf(course));

const time = (day: number, hour = 9): string =>
  `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00.000Z`;

/** A session of the course with `count` answers cycling through its notes, the first `wrong` of them wrong. */
const session = (id: string, course: Course, day: number, count = 15, wrong = 0, hour = 9): SessionRecord =>
  courseSessionRecord(id, course, time(day, hour), count, wrong);

const mastery = (records: SessionRecord[], course: Course = doSol, offset = utc) =>
  masteryProgress(exerciseOf(course), new SessionHistory(records), offset);

const note = (degree: ScaleDegree, octave = 0): PresetNote => ({ degree, octave });

function attempt(exercise: string, expected: PresetNote[], answered: ScaleDegree[]): Attempt {
  return { exercise, type: "dictation", difficulty: 1, key: 0, given: [], expected, answered, replays: 0, seconds: 1 };
}

function sessionOf(id: string, day: number, attempts: Attempt[]): SessionRecord {
  return { ...session(id, doSol, day), attempts };
}

describe("new degrees", () => {
  it("weights a degree as new only when all of its notes are new", () => {
    expect(newDegrees(courses[0])).toEqual([D.one, D.five]);
    expect(newDegrees(courses[1])).toEqual([D.three]);
    // Upper do is new in course 3, but do is not.
    expect(courses[2].newTones.map(({ degree }) => degree)).toEqual([D.one]);
    expect(newDegrees(courses[2])).toEqual([]);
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
      courseSessionRecord("a", doSol, "2026-12-01T23:30:00.000Z", 15),
      courseSessionRecord("b", doSol, "2026-12-02T00:30:00Z", 15),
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
    const unreadable = courseSessionRecord("x", doSol, "yesterday", 15);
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

  it("counts a multi-note item right only if every note is, and each note toward its degree", () => {
    const identity = identityOf(doSol);
    const result = mastery([sessionOf("a", 1, [attempt(identity, [note(D.one), note(D.five)], [D.one, D.one])])]);
    expect(result.overallAccuracy).toBe(0);
    expect(result.degrees.map(({ correct, answers }) => [correct, answers])).toEqual([
      [1, 1],
      [0, 1],
    ]);
  });

  it("ignores attempts of other exercises", () => {
    const records = [session("a", courses[1], 1), session("b", courses[1], 2)];
    expect(mastery(records, courses[1]).isMet).toBe(true);
    expect(mastery(records).attempts).toBe(0);
  });
});

describe("needs review", () => {
  const mastered = (course: Course): CurriculumProgress => ({
    passedCourseIDs: [],
    masteredExercises: { [identityOf(course)]: time(1) },
  });

  it("marks a mastered exercise below 70% over its last twenty attempts", () => {
    const history = new SessionHistory([session("a", doSol, 1, 30), session("b", doSol, 2, 20, 7)]);
    expect(needsReview(mastered(doSol), exerciseOf(doSol), history)).toBe(true);
  });

  it("doesn't mark one at 70% exactly", () => {
    const history = new SessionHistory([session("a", doSol, 1, 30), session("b", doSol, 2, 20, 6)]);
    expect(needsReview(mastered(doSol), exerciseOf(doSol), history)).toBe(false);
  });

  it("doesn't judge fewer than twenty attempts", () => {
    const history = new SessionHistory([session("a", doSol, 2, 19, 19)]);
    expect(needsReview(mastered(doSol), exerciseOf(doSol), history)).toBe(false);
  });

  it("doesn't mark an exercise that isn't mastered", () => {
    const history = new SessionHistory([session("a", doSol, 2, 20, 20)]);
    expect(needsReview(emptyCurriculumProgress, exerciseOf(doSol), history)).toBe(false);
  });
});

describe("passing a course", () => {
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
  const course: Course = { id: "c", title: "C", objective: "", tones, newTones: [], exercises: [cadence, drone], pass: { points: 3 } };
  const progressWith = (...exercises: Exercise[]): CurriculumProgress => ({
    passedCourseIDs: [],
    masteredExercises: Object.fromEntries(exercises.map((mastered) => [exerciseIdentityOf(mastered), time(1)])),
  });

  it("needs every core exercise mastered and enough points", () => {
    expect(isPassRuleMet(progressWith(cadence, drone), course)).toBe(true);
    expect(isPassRuleMet(progressWith(cadence), course)).toBe(false);
    expect(isPassRuleMet(progressWith(drone), { ...course, pass: { points: 2 } })).toBe(false);
    expect(isPassRuleMet(progressWith(cadence), { ...course, pass: { points: 1 } })).toBe(true);
  });

  it("suggests the first course not yet passed", () => {
    expect(suggestedCourse(emptyCurriculumProgress, scaleDegrees)).toBe(courses[0]);
    expect(suggestedCourse({ passedCourseIDs: ["scaleDegrees.1", "scaleDegrees.3"], masteredExercises: {} }, scaleDegrees)).toBe(courses[1]);
    expect(suggestedCourse({ passedCourseIDs: courses.map(({ id }) => id), masteredExercises: {} }, scaleDegrees)).toBeUndefined();
  });
});

describe("recording a session's progress", () => {
  const record = (progress: CurriculumProgress, records: SessionRecord[], curriculum: Curriculum = scaleDegrees) =>
    recordSessionProgress(progress, curriculum, records.at(-1)!, new SessionHistory(records), utc);
  const passing = (course: Course): SessionRecord[] => [session(`${course.id}-a`, course, 1, 60), session(`${course.id}-b`, course, 2)];

  it("masters the exercise at the session's end and passes its course", () => {
    const { progress, passedCourses } = record(emptyCurriculumProgress, passing(doSol));
    expect(passedCourses).toEqual([doSol]);
    expect(progress).toEqual({ passedCourseIDs: [doSol.id], masteredExercises: { [identityOf(doSol)]: time(2) } });
  });

  it("passes nothing while mastery isn't met", () => {
    const { progress, passedCourses } = record(emptyCurriculumProgress, [session("a", doSol, 1, 30)]);
    expect(passedCourses).toEqual([]);
    expect(progress).toEqual(emptyCurriculumProgress);
  });

  it("masters the exercises with tones it includes and no higher difficulty, passing their courses", () => {
    const { progress, passedCourses } = record(emptyCurriculumProgress, passing(courses[5]));
    expect(passedCourses).toEqual(courses.slice(0, 6));
    expect(Object.keys(progress.masteredExercises)).toEqual(courses.slice(0, 6).map(identityOf));
  });

  it("doesn't master an included exercise of higher difficulty", () => {
    const tones = makeNoteSet("t", "T", [note(D.one), note(D.five)])!;
    const params = { tones, context: "cadence", length: 1, cadenceFrequency: "every", range: "oneOctave" } as const;
    const easy: Course = { ...doSol, id: "easy", exercises: [{ ...exerciseOf(doSol), difficulty: 1 }] };
    const hard: Course = { ...doSol, id: "hard", tones, exercises: [{ id: "x", type: "dictation", params, difficulty: 2, core: true }] };
    const curriculum = { ...scaleDegrees, courses: [hard, courses[1]], units: [] };
    expect(record(emptyCurriculumProgress, passing(courses[1]), curriculum).passedCourses).toEqual([courses[1]]);
    expect(record(emptyCurriculumProgress, passing(courses[1]), { ...curriculum, courses: [easy, courses[1]] }).passedCourses).toEqual([
      easy,
      courses[1],
    ]);
  });

  it("doesn't master an exercise with other parameters, such as a drone", () => {
    const { passedCourses } = record(emptyCurriculumProgress, passing(courses[11]));
    expect(passedCourses).toEqual([courses[0], courses[1], courses[11]]);
  });

  it("checks only the exercises practised in the session", () => {
    const records = [...passing(doSol), session("other", courses[1], 3, 3)];
    expect(record(emptyCurriculumProgress, records).passedCourses).toEqual([]);
  });

  it("keeps mastered exercises and passed courses, once each", () => {
    const earlier = { passedCourseIDs: [doSol.id], masteredExercises: { [identityOf(doSol)]: time(1) } };
    const weak = [session("a", doSol, 1, 15, 15), session("b", doSol, 2, 15, 15)];
    expect(record(earlier, weak)).toEqual({ progress: earlier, passedCourses: [], masteredExercises: [] });
    const { progress } = record(earlier, passing(courses[1]));
    expect(progress).toEqual({
      passedCourseIDs: [doSol.id, courses[1].id],
      masteredExercises: { [identityOf(doSol)]: time(1), [identityOf(courses[1])]: time(2) },
    });
  });

  it("passes a course whose rule an earlier mastery already meets", () => {
    const earlier = { passedCourseIDs: [], masteredExercises: { [identityOf(doSol)]: time(1) } };
    expect(record(earlier, [session("a", courses[1], 1, 1)]).passedCourses).toEqual([doSol]);
  });

  it("parses stored progress", () => {
    const progress = { passedCourseIDs: ["scaleDegrees.2"], masteredExercises: { a: time(1) } };
    expect(parseCurriculumProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
    expect(parseCurriculumProgress(null)).toBeUndefined();
    expect(parseCurriculumProgress({ passedCourseIDs: [], masteredExercises: [] })).toBeUndefined();
  });
});

describe("checking the whole history", () => {
  const check = (progress: CurriculumProgress, records: SessionRecord[]) =>
    recordHistoryProgress(progress, scaleDegrees, new SessionHistory(records), utc);
  const passing = [session("a", doSol, 1, 60), session("b", doSol, 2)];

  it("masters every exercise that meets the rule, at the end of its latest session, and passes its course", () => {
    const { progress, passedCourses, masteredExercises } = check(emptyCurriculumProgress, [...passing, session("other", courses[1], 3, 3)]);
    expect(passedCourses).toEqual([doSol]);
    expect(masteredExercises).toEqual([exerciseOf(doSol)]);
    expect(progress).toEqual({ passedCourseIDs: [doSol.id], masteredExercises: { [identityOf(doSol)]: time(2) } });
  });

  it("masters included exercises too, when the exercise that includes them was last practised", () => {
    const { progress } = check(emptyCurriculumProgress, [
      session("early", doSol, 1, 3),
      session("a", courses[1], 2, 60),
      session("b", courses[1], 3),
    ]);
    expect(progress).toEqual({
      passedCourseIDs: [doSol.id, courses[1].id],
      masteredExercises: { [identityOf(doSol)]: time(3), [identityOf(courses[1])]: time(3) },
    });
  });

  it("changes nothing when the history doesn't meet the rule", () => {
    for (const records of [[], [session("a", doSol, 1, 60)], [session("a", doSol, 1), session("b", doSol, 2, 15, 8)]]) {
      expect(check(emptyCurriculumProgress, records)).toEqual({ progress: emptyCurriculumProgress, passedCourses: [], masteredExercises: [] });
    }
  });

  it("keeps earlier mastery and its time, whatever the history", () => {
    const earlier = { passedCourseIDs: [doSol.id], masteredExercises: { [identityOf(doSol)]: time(1) } };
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

describe("course pass fraction", () => {
  const course = scaleDegrees.courses[4];
  const [core, , melody] = course.exercises;
  const progressWith = (...exercises: Exercise[]): CurriculumProgress => ({
    passedCourseIDs: [],
    masteredExercises: Object.fromEntries(exercises.map((mastered) => [exerciseIdentityOf(mastered), time(1)])),
  });
  const half = () => 0.5;

  it("is 0 with nothing practised", () => {
    expect(coursePassFraction(emptyCurriculumProgress, course, () => 0)).toBe(0);
  });

  it("is 1 for a passed course", () => {
    expect(coursePassFraction({ passedCourseIDs: [course.id], masteredExercises: {} }, course, () => 0)).toBe(1);
  });

  it("counts part of the focus exercise's points", () => {
    expect(focusExercise(emptyCurriculumProgress, course)).toBe(core);
    expect(coursePassFraction(emptyCurriculumProgress, course, half)).toBeCloseTo((0.5 * core.difficulty) / course.pass.points);
  });

  it("waits on the core exercise even with a melody's points mastered", () => {
    expect(melody.difficulty).toBeGreaterThanOrEqual(course.pass.points);
    expect(coursePassFraction(progressWith(melody), course, half)).toBe(0.5);
  });

  it("never looks full while the course isn't passed", () => {
    expect(coursePassFraction(progressWith(core, melody), course, half)).toBe(0.95);
  });
});
