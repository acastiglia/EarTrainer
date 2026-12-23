import { describe, expect, it } from "vitest";
import {
  SessionHistory,
  coreExercises,
  defaultPlannerSettings,
  emptyCurriculumProgress,
  exerciseChoices,
  exerciseDefaultDifficulty,
  exerciseIdentityOf,
  exerciseInstruction,
  fixedUtcOffset,
  majorKeysPath,
  recordSessionProgress,
  scaleDegrees,
} from "../src/core";
import type { Attempt, Course, Exercise, SessionRecord } from "../src/core";
import { courseSessionRecord } from "./app/fakes";

const courses = scaleDegrees.courses;

/** Each exercise of the course as a short description of its parameters, difficulty and whether it is core. */
function summary(course: Course): string[] {
  return course.exercises.map((exercise) => {
    const { length, context, missing } = exercise.params;
    const fill = missing === undefined ? "" : ` fill ${missing}`;
    return `${length}${fill}, ${context}: ${exercise.difficulty}${exercise.core ? " core" : ""}`;
  });
}

describe("Scale degrees: major keys", () => {
  it("has an id, a title, a description and the default planner settings", () => {
    expect(scaleDegrees.id).toBe("scaleDegrees");
    expect(scaleDegrees.title).toBe("Scale degrees: major keys");
    expect(scaleDegrees.description).not.toBe("");
    expect(scaleDegrees.planner).toBe(defaultPlannerSettings);
  });

  it("has a course per Major keys level, with unique ids, its notes, new notes, a short title and an objective", () => {
    expect(courses.map(({ id }) => id)).toEqual(majorKeysPath.levels.map((_, index) => `scaleDegrees.${index + 1}`));
    expect(courses.map(({ title }) => title)).toEqual(majorKeysPath.levels.map(({ title }) => title.replace(/^Level \d+ · /, "")));
    for (const [index, course] of courses.entries()) {
      const level = majorKeysPath.levels[index];
      expect(course.tones.notes).toEqual(level.noteSet.notes);
      expect(course.tones.title).toBe(`Course ${index + 1} · ${course.title}`);
      expect(course.newTones).toEqual(level.newNotes);
      expect(course.objective).not.toBe("");
    }
    expect(courses[0].objective).toBe("Tell do from sol after a cadence");
  });

  it("groups every course into a unit once, in order", () => {
    expect(scaleDegrees.units.flatMap(({ courseIDs }) => courseIDs)).toEqual(courses.map(({ id }) => id));
  });

  it("gives courses 1 to 5 the proposal's exercises that exist yet, at the types' starting difficulties", () => {
    expect(courses.slice(0, 5).map(summary)).toEqual([
      ["1, cadence: 1 core"],
      ["1, cadence: 1 core", "1, drone: 2", "3 fill 1, cadence: 2", "3, cadence: 3"],
      ["1, cadence: 1 core", "3 fill 1, cadence: 2", "3, cadence: 3", "4 fill 2, cadence: 3", "4, cadence: 4"],
      ["1, cadence: 1 core", "3 fill 1, cadence: 2", "3, cadence: 3"],
      ["1, cadence: 2 core", "4 fill 1, cadence: 3", "4, cadence: 5", "1, drone: 3"],
    ]);
    expect(courses.slice(0, 5).map(({ pass }) => pass.points)).toEqual([1, 1, 1, 1, 2]);
  });

  it("asks every course's exercises from the course's tones, melodies leaping up to an octave", () => {
    for (const course of courses) {
      for (const exercise of course.exercises) {
        expect(exercise.params.tones).toBe(course.tones);
        expect(exercise.params.cadenceFrequency).toBe("every");
        expect(exercise.params.range).toBe("oneOctave");
        expect(exercise.params.maxInterval).toBeUndefined();
      }
    }
  });

  it("gives each exercise a unique id in its course and a difficulty from 1 to 5, its type's starting value", () => {
    for (const course of courses) {
      expect(new Set(course.exercises.map(({ id }) => id)).size).toBe(course.exercises.length);
      expect(new Set(course.exercises.map(exerciseIdentityOf)).size).toBe(course.exercises.length);
      for (const exercise of course.exercises) {
        expect(exercise.difficulty).toBeGreaterThanOrEqual(1);
        expect(exercise.difficulty).toBeLessThanOrEqual(5);
        expect(exercise.difficulty).toBe(exerciseDefaultDifficulty(exercise));
      }
    }
  });

  it("makes one note after a cadence the one core exercise of every course, enough on its own for the points", () => {
    for (const course of courses) {
      const [core, ...others] = coreExercises(course);
      expect(others).toEqual([]);
      expect(core).toBe(course.exercises[0]);
      expect(core.params).toMatchObject({ length: 1, context: course.id === "scaleDegrees.13" ? "drone" : "cadence" });
      expect(core.difficulty).toBeGreaterThanOrEqual(course.pass.points);
    }
  });

  it("keeps courses 6 onward to one note for now, worth its difficulty, the last over a drone", () => {
    expect(courses.slice(5).map(summary)).toEqual([
      ["1, cadence: 2 core"],
      ["1, cadence: 2 core"],
      ["1, cadence: 2 core"],
      ["1, cadence: 3 core"],
      ["1, cadence: 3 core"],
      ["1, cadence: 3 core"],
      ["1, cadence: 3 core"],
      ["1, drone: 4 core"],
    ]);
    expect(courses.slice(5).map(({ pass }) => pass.points)).toEqual([2, 2, 2, 3, 3, 3, 3, 4]);
    expect(courses[5].objective).toBe("Add fa, the half step above mi");
    expect(courses[12].objective).toBe("Name all twelve degrees over a drone");
  });

  it("gives Dictation identities with its length, and its instruction", () => {
    const dictation = courses[1].exercises[3];
    expect(exerciseIdentityOf(courses[1].exercises[2])).toBe("dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave|fill1");
    expect(exerciseInstruction(courses[1].exercises[2])).toBe("Fill in the missing note");
    expect(exerciseInstruction(courses[2].exercises[3])).toBe("Fill in the 2 missing notes");
    expect(exerciseIdentityOf(dictation)).toBe("dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave");
    expect(exerciseInstruction(dictation)).toBe("Play the 3 notes");
    expect(exerciseInstruction(courses[0].exercises[0])).toBe("Play the note");
    expect(exerciseIdentityOf(courses[1].exercises[1])).toBe("dictation|0.0,4.0,7.0|len1|drone|every|oneOctave");
  });

  it("offers course 1's one note alone, and course 2's drone, fill-in and melody as stretch from the start", () => {
    const choicesOf = (course: Course) =>
      exerciseChoices(course, emptyCurriculumProgress, new SessionHistory(), new Date(), scaleDegrees.planner).map(({ exercise, status, weight }) => [exercise.id, status, weight]);
    expect(choicesOf(courses[0])).toEqual([["dictation1", "frontier", 4]]);
    expect(choicesOf(courses[1])).toEqual([
      ["dictation1", "frontier", 4],
      ["dictation1Drone", "stretch", 1],
      ["dictation3Fill1", "stretch", 1],
      ["dictation3", "stretch", 1],
    ]);
    // Course 3's 4-note melody is three steps above its one note, so it waits for the 3-note melody's turn.
    expect(choicesOf(courses[2]).map(([, status]) => status)).toEqual(["frontier", "stretch", "stretch", "stretch", "tooHard"]);
    // Course 5's fill-in is one step above its one note, so its first melodies come before mastery.
    expect(choicesOf(courses[4]).map(([id, status]) => `${id} ${status}`)).toEqual([
      "dictation1 frontier",
      "dictation4Fill1 stretch",
      "dictation4 tooHard",
      "dictation1Drone stretch",
    ]);
  });
});

describe("Scale degrees mastery", () => {
  const utc = fixedUtcOffset(0);

  function dictationAttempt(exercise: Exercise, day: number): Attempt {
    if (exercise.type !== "dictation") throw new Error("not dictation");
    const notes = exercise.params.tones.notes;
    const expected = Array.from({ length: exercise.params.length }, (_, index) => notes[(index + day) % notes.length]);
    return {
      exercise: exerciseIdentityOf(exercise),
      type: "dictation",
      difficulty: exercise.difficulty,
      key: 0,
      given: [],
      expected,
      answered: expected.map(({ degree }) => degree),
      replays: 0,
      seconds: 2,
    };
  }

  /** Two days of right answers to the course's exercise, 15 attempts each. */
  function masteringSessions(course: Course, exercise: Exercise): SessionRecord[] {
    return [1, 2].map((day) => ({
      ...courseSessionRecord(`${day}`, course, `2026-12-1${day}T09:00:00.000Z`),
      attempts: Array.from({ length: 15 }, (_, index) => dictationAttempt(exercise, index)),
    }));
  }

  it("masters a dictation exercise and the same dictation of fewer tones at no higher difficulty, listing only the first", () => {
    const course3Dictation = courses[2].exercises[1];
    const sessions = masteringSessions(courses[2], course3Dictation);
    const { progress, passedCourses, masteredExercises } = recordSessionProgress(
      emptyCurriculumProgress,
      scaleDegrees,
      sessions.at(-1)!,
      new SessionHistory(sessions),
      utc,
    );
    expect(masteredExercises).toEqual([course3Dictation]);
    expect(Object.keys(progress.masteredExercises).sort()).toEqual(
      [courses[1].exercises[2], course3Dictation].map(exerciseIdentityOf).sort(),
    );
    expect(passedCourses).toEqual([]);
  });
});
