import { describe, expect, it } from "vitest";
import {
  Planner,
  ScaleDegree,
  builtInCurricula,
  builtInNoteSet,
  exerciseIdentityOf,
  exerciseTypeIDs,
  isExerciseTypeID,
  parseSessionRecord,
  seededRandomSource,
} from "../src/core";
import type { ExerciseType, ExerciseTypeID, Item } from "../src/core";
import { activeExercise } from "../src/app/activeExercise";
import { melodyExercise, splitExerciseTones } from "../src/core/curriculum/course";
import { exerciseName } from "../src/ui/levelMarkup";
import { courseSessionRecord } from "./app/fakes";

/**
 * Every built-in exercise as "course/exercise difficulty identity". Mastery and history are kept by identity, so a
 * change here loses learners' progress: change it only on purpose (identities were last reset by one exercise type,
 * 21 Dec 2026, when there were no learners yet).
 */
const builtInExercises = [
  "scaleDegrees.1/dictation1 1 dictation|0.0,7.0|len1|cadence|every|oneOctave",
  "scaleDegrees.2/dictation1 1 dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave",
  "scaleDegrees.2/dictation1Drone 2 dictation|0.0,4.0,7.0|len1|drone|every|oneOctave",
  "scaleDegrees.2/dictation3Fill1 2 dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave|fill1",
  "scaleDegrees.2/dictation3 3 dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave",
  "scaleDegrees.3/dictation1 1 dictation|0.0,4.0,7.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.3/dictation3Fill1 2 dictation|0.0,4.0,7.0,0.1|len3|cadence|every|oneOctave|fill1",
  "scaleDegrees.3/dictation3 3 dictation|0.0,4.0,7.0,0.1|len3|cadence|every|oneOctave",
  "scaleDegrees.3/dictation4Fill2 3 dictation|0.0,4.0,7.0,0.1|len4|cadence|every|oneOctave|fill2",
  "scaleDegrees.3/dictation4 4 dictation|0.0,4.0,7.0,0.1|len4|cadence|every|oneOctave",
  "scaleDegrees.4/dictation1 1 dictation|0.0,2.0,4.0,7.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.4/dictation3Fill1 2 dictation|0.0,2.0,4.0,7.0,0.1|len3|cadence|every|oneOctave|fill1",
  "scaleDegrees.4/dictation3 3 dictation|0.0,2.0,4.0,7.0,0.1|len3|cadence|every|oneOctave",
  "scaleDegrees.5/dictation1 2 dictation|0.0,2.0,4.0,7.0,9.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.5/dictation4Fill1 3 dictation|0.0,2.0,4.0,7.0,9.0,0.1|len4|cadence|every|oneOctave|fill1",
  "scaleDegrees.5/dictation4 5 dictation|0.0,2.0,4.0,7.0,9.0,0.1|len4|cadence|every|oneOctave",
  "scaleDegrees.5/dictation1Drone 3 dictation|0.0,2.0,4.0,7.0,9.0,0.1|len1|drone|every|oneOctave",
  "scaleDegrees.6/dictation1 2 dictation|0.0,2.0,4.0,5.0,7.0,9.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.7/dictation1 2 dictation|0.0,2.0,4.0,5.0,7.0,9.0,11.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.8/dictation1 2 dictation|0.0,2.0,4.0,5.0,7.0,9.0,10.0,11.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.9/dictation1 3 dictation|0.0,2.0,3.0,4.0,5.0,7.0,8.0,9.0,10.0,11.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.10/dictation1 3 dictation|0.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,9.0,10.0,11.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.11/dictation1 3 dictation|0.0,1.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,9.0,10.0,11.0,0.1|len1|cadence|every|oneOctave",
  "scaleDegrees.12/dictation1 3 dictation|0.0,1.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,9.0,10.0,11.0|len1|cadence|every|oneOctave",
  "scaleDegrees.13/dictation1Drone 4 dictation|0.0,1.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,9.0,10.0,11.0|len1|drone|every|oneOctave",
  "majorKeys.1/dictation1 1 dictation|0.0,7.0|len1|cadence|every|oneOctave",
  "majorKeys.2/dictation1 1 dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave",
  "majorKeys.3/dictation1 1 dictation|0.0,4.0,7.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.4/dictation1 1 dictation|0.0,2.0,4.0,7.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.5/dictation1 2 dictation|0.0,2.0,4.0,7.0,9.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.6/dictation1 2 dictation|0.0,2.0,4.0,5.0,7.0,9.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.7/dictation1 2 dictation|0.0,2.0,4.0,5.0,7.0,9.0,11.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.8/dictation1 2 dictation|0.0,2.0,4.0,5.0,7.0,9.0,10.0,11.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.9/dictation1 3 dictation|0.0,2.0,3.0,4.0,5.0,7.0,8.0,9.0,10.0,11.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.10/dictation1 3 dictation|0.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,9.0,10.0,11.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.11/dictation1 3 dictation|0.0,1.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,9.0,10.0,11.0,0.1|len1|cadence|every|oneOctave",
  "majorKeys.12/dictation1 3 dictation|0.0,1.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,9.0,10.0,11.0|len1|cadence|every|oneOctave",
  "majorKeys.13/dictation1Drone 4 dictation|0.0,1.0,2.0,3.0,4.0,5.0,6.0,7.0,8.0,9.0,10.0,11.0|len1|drone|every|oneOctave",
];

describe("exercise identities", () => {
  it("stay as they are for every built-in exercise", () => {
    const exercises = builtInCurricula.flatMap(({ courses }) =>
      courses.flatMap((course) => course.exercises.map((exercise) => `${course.id}/${exercise.id} ${exercise.difficulty} ${exerciseIdentityOf(exercise)}`)),
    );
    expect(exercises).toEqual(builtInExercises);
  });
});

describe("course melody exercises", () => {
  const doMiSol = builtInNoteSet("doMiSol")!;

  it("resolve to do by default, and can be set not to, one harder, with its own id, identity and name", () => {
    const resolving = melodyExercise(doMiSol, 3);
    const plain = melodyExercise(doMiSol, 3, { resolve: false });
    expect(resolving.params).not.toHaveProperty("resolve");
    expect(plain).toMatchObject({ id: "dictation3NoResolve", difficulty: resolving.difficulty + 1 });
    expect(exerciseIdentityOf(plain)).toBe(`${exerciseIdentityOf(resolving)}|noResolve`);
    expect(exerciseName(resolving)).toBe("3 notes");
    expect(exerciseName(plain)).toBe("3 notes · no resolution");
    expect(exerciseName(melodyExercise(doMiSol, 1, { context: "drone", resolve: false }))).toBe("1 note · drone · no resolution");
  });
});

describe("course fill-in exercises", () => {
  const doMiSol = builtInNoteSet("doMiSol")!;

  it("can name the given notes, one easier, with their own id, identity and name", () => {
    const hidden = melodyExercise(doMiSol, 4, { missing: 2 });
    const named = melodyExercise(doMiSol, 4, { missing: 2, nameGiven: true });
    expect(hidden.params).not.toHaveProperty("nameGiven");
    expect(named).toMatchObject({ id: "dictation4Fill2Named", difficulty: hidden.difficulty - 1 });
    expect(exerciseIdentityOf(named)).toBe(`${exerciseIdentityOf(hidden)}|named`);
    expect(splitExerciseTones(named).otherParams).toContain("|fill2|named|");
    expect(exerciseName(named)).toBe("Fill in 2 of 4 · named");
  });

  it("has nothing to name without notes filled in", () => {
    expect(melodyExercise(doMiSol, 3, { nameGiven: true })).toEqual(melodyExercise(doMiSol, 3));
  });
});

describe("exercise types", () => {
  it("has one type for now, every exercise a melody", () => {
    expect(exerciseTypeIDs).toEqual(["dictation"]);
    expect(isExerciseTypeID("dictation")).toBe(true);
    expect(isExerciseTypeID("identify")).toBe(false);
  });

  it("drops session records whose attempts have a type no longer known, without failing", () => {
    const record = courseSessionRecord("old", builtInCurricula[0].courses[0], "2026-12-19T09:00:00.000Z", 3);
    const json = JSON.parse(JSON.stringify(record));
    expect(parseSessionRecord(json)).toEqual(record);
    json.attempts[0].type = "identify";
    expect(parseSessionRecord(json)).toBeUndefined();
  });

  it("reads a free practice session with a random context, and no other context", () => {
    const record = courseSessionRecord("old", builtInCurricula[0].courses[0], "2026-12-19T09:00:00.000Z", 3);
    const json = JSON.parse(JSON.stringify(record));
    json.settings.context = "random";
    expect(parseSessionRecord(json)?.settings.context).toBe("random");
    json.settings.context = "sometimes";
    expect(parseSessionRecord(json)).toBeUndefined();
  });

  it("runs another type through the planner and the session's exercise by its parameters alone", () => {
    // A second kind of task, here only in a test: sing back one fixed degree. The session and the planner reach a
    // type only through `ExerciseType<Params>`, so a new type needs its id in `ExerciseTypeID` and nothing else here.
    interface SingParams { degree: ScaleDegree }
    const sing: ExerciseType<SingParams> = {
      id: "sing" as ExerciseTypeID,
      instruction: () => "Sing the note",
      identity: ({ degree }) => `sing|${degree}`,
      defaultDifficulty: () => 2,
      degrees: ({ degree }) => [degree],
      generate: ({ degree }, { key }): Item => ({ id: "sung", key, given: [], expected: [{ degree, octave: 0 }] }),
      promptEvents: () => [],
      replayEvents: () => [],
      feedbackEvents: () => [],
      grade: (item) => ({ correct: true, notes: item.expected.map(({ degree }) => ({ expected: degree, answered: degree, correct: true })) }),
    };
    const exercise = activeExercise(sing, { degree: ScaleDegree.five });
    expect(exercise).toMatchObject({ type: "sing", instruction: "Sing the note", identity: "sing|7", difficulty: 2, degrees: [ScaleDegree.five] });
    const item = exercise.next(new Planner(5, seededRandomSource(1n)), new Map());
    expect(item.expected).toEqual([{ degree: ScaleDegree.five, octave: 0 }]);
    expect(exercise.grade(item, [67]).correct).toBe(true);
  });
});
