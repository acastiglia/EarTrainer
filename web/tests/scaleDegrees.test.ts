import { describe, expect, it } from "vitest";
import {
  SessionHistory,
  builtInCurricula,
  builtInCurriculum,
  classicLevels,
  coreExercises,
  defaultCurriculum,
  defaultPlannerSettings,
  emptyCurriculumProgress,
  exerciseChoices,
  exerciseDefaultDifficulty,
  exerciseIdentityOf,
  exerciseInstruction,
  fixedUtcOffset,
  majorKeysPath,
  melodyShapes,
  recordSessionProgress,
  scaleDegrees,
  scaleDegreesCourseForClassic,
  scaleDegreesProgressFromClassic,
} from "../src/core";
import type { Attempt, Course, Exercise, SessionRecord } from "../src/core";
import { courseSessionRecord } from "./app/fakes";

const courses = scaleDegrees.courses;

/** Each exercise of the course as type, a short description of its parameters, difficulty and whether it is core. */
function summary(course: Course): string[] {
  return course.exercises.map((exercise) => {
    const parameters =
      exercise.type === "identify"
        ? exercise.params.context
        : `${exercise.params.length} notes from ${exercise.params.startOn}, ${exercise.params.context}`;
    return `${exercise.type} (${parameters}) ${exercise.difficulty}${exercise.core ? " core" : ""}`;
  });
}

describe("Scale degrees: major keys", () => {
  it("is the default and listed first, before Classic levels", () => {
    expect(scaleDegrees.id).toBe("scaleDegrees");
    expect(scaleDegrees.title).toBe("Scale degrees: major keys");
    expect(scaleDegrees.description).not.toBe("");
    expect(defaultCurriculum).toBe(scaleDegrees);
    expect(builtInCurricula).toEqual([scaleDegrees, classicLevels]);
    expect(builtInCurriculum("scaleDegrees")).toBe(scaleDegrees);
    expect(scaleDegrees.planner).toBe(defaultPlannerSettings);
  });

  it("has a course per Major keys level, with unique ids, its notes, new notes, a short title and an objective", () => {
    expect(courses.map(({ id }) => id)).toEqual(majorKeysPath.levels.map((_, index) => `scaleDegrees.${index + 1}`));
    expect(courses.map(({ title }) => title)).toEqual(classicLevels.courses.map(({ title }) => title));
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
      ["identify (cadence) 1 core", "dictation (2 notes from any, cadence) 2", "dictation (3 notes from any, cadence) 3"],
      ["identify (cadence) 1 core", "identify (drone) 2", "dictation (3 notes from do, cadence) 3"],
      ["identify (cadence) 1 core", "dictation (3 notes from any, cadence) 3", "dictation (4 notes from any, cadence) 4"],
      ["identify (cadence) 1 core", "dictation (3 notes from any, cadence) 4"],
      ["identify (cadence) 2 core", "dictation (4 notes from any, cadence) 5", "identify (drone) 3"],
    ]);
    expect(courses.slice(0, 5).map(({ pass }) => pass.points)).toEqual([1, 1, 1, 1, 2]);
  });

  it("asks every course's exercises from the course's tones, dictation with every melody shape", () => {
    for (const course of courses) {
      for (const exercise of course.exercises) {
        expect(exercise.params.tones).toBe(course.tones);
        expect(exercise.params.cadenceFrequency).toBe("every");
        expect(exercise.params.range).toBe("oneOctave");
        if (exercise.type === "dictation") expect(exercise.params.shapes).toEqual(melodyShapes);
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

  it("makes Identify after a cadence the one core exercise of every course, enough on its own for the points", () => {
    for (const course of courses) {
      const [core, ...others] = coreExercises(course);
      expect(others).toEqual([]);
      expect(core).toBe(course.exercises[0]);
      expect(core.type).toBe("identify");
      expect(core.difficulty).toBeGreaterThanOrEqual(course.pass.points);
    }
  });

  it("shares each course's Identify exercise with the Classic levels course of the same number", () => {
    for (const [index, course] of courses.entries()) {
      expect(exerciseIdentityOf(course.exercises[0])).toBe(exerciseIdentityOf(classicLevels.courses[index].exercises[0]));
    }
  });

  it("keeps courses 6 onward as Classic levels' Identify-only courses for now, with the same points", () => {
    for (const [index, course] of courses.entries()) {
      if (index < 5) continue;
      const classic = classicLevels.courses[index];
      expect(course.exercises).toHaveLength(1);
      expect(course.exercises[0].difficulty).toBe(classic.exercises[0].difficulty);
      expect(course.pass.points).toBe(classic.pass.points);
      expect(course.objective).toBe(classic.objective);
    }
    expect(courses[12].exercises[0].params.context).toBe("drone");
  });

  it("gives Dictation identities with its length and start, and its instruction", () => {
    const dictation = courses[1].exercises[2];
    expect(exerciseIdentityOf(dictation)).toBe("dictation|0.0,4.0,7.0|len3|startDo|cadence|every|oneOctave");
    expect(exerciseInstruction(dictation)).toBe("Write down the 3-note melody");
    expect(exerciseInstruction(courses[0].exercises[0])).toBe("Name the note");
  });

  it("offers Dictation from course 1, as a stretch, while the longer melody waits", () => {
    const choices = exerciseChoices(courses[0], emptyCurriculumProgress, new SessionHistory(), new Date(), scaleDegrees.planner);
    expect(choices.map(({ exercise, status, weight }) => [exercise.id, status, weight])).toEqual([
      ["identify", "frontier", 4],
      ["dictation2", "stretch", 1],
      ["dictation3", "tooHard", 0],
    ]);
  });
});

describe("Scale degrees progress from Classic levels", () => {
  it("maps Classic course N to Scale degrees course N", () => {
    expect(scaleDegreesCourseForClassic("majorKeys.1")).toBe("scaleDegrees.1");
    expect(scaleDegreesCourseForClassic("majorKeys.12")).toBe("scaleDegrees.12");
    expect(scaleDegreesCourseForClassic("majorKeys.13")).toBe("scaleDegrees.13");
    for (const id of ["majorKeys.0", "majorKeys.14", "majorKeys.x", "scaleDegrees.1", ""]) {
      expect(scaleDegreesCourseForClassic(id)).toBeUndefined();
    }
  });

  it("carries over the passed courses in order and the mastered exercises Scale degrees has", () => {
    const [one, two] = classicLevels.courses.map((course) => exerciseIdentityOf(course.exercises[0]));
    const classic = {
      passedCourseIDs: ["majorKeys.2", "majorKeys.1", "unknown"],
      masteredExercises: { [one]: "2026-12-18T09:00:00.000Z", [two]: "2026-12-19T09:00:00.000Z", other: "2026-12-19T09:00:00.000Z" },
    };
    const seeded = scaleDegreesProgressFromClassic(classic);
    expect(seeded).toEqual({
      passedCourseIDs: ["scaleDegrees.2", "scaleDegrees.1"],
      masteredExercises: { [one]: "2026-12-18T09:00:00.000Z", [two]: "2026-12-19T09:00:00.000Z" },
    });
    expect(scaleDegreesProgressFromClassic(emptyCurriculumProgress)).toEqual(emptyCurriculumProgress);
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
      [exerciseIdentityOf(courses[0].exercises[2]), exerciseIdentityOf(course3Dictation)].sort(),
    );
    expect(passedCourses).toEqual([]);
  });
});
