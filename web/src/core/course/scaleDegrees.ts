import { majorKeysPath } from "../level";
import type { Level } from "../level";
import { makeNoteSet } from "../noteSet";
import type { NoteSet } from "../noteSet";
import { defaultPlannerSettings, melodyExercise } from "./lesson";
import type { Lesson, Course, CourseUnit, Exercise } from "./lesson";

interface LessonDesign {
  objective: string;
  /** The lesson's exercises after its core one-note melody after a cadence. */
  exercises: (tones: NoteSet) => Exercise[];
  points: number;
}

/**
 * Lessons 1 to 5 of the course proposal, every exercise a melody. Lessons 2 to 5 also ask melodies with notes filled in, a step between one
 * note and the whole melody. Resolve (lesson 4) and Complete the I arpeggio
 * (lesson 2) are on hold. Difficulties are the starting values (see the proposal's "as built" notes); every lesson
 * still passes on its one-note core exercise alone.
 */
const designedLessons: readonly LessonDesign[] = [
  {
    objective: "Tell do from sol after a cadence",
    // No melodies: with two notes there are only two melodies of each length, and once one note is mastered they
    // would make up most of the lesson's questions. Melodies start in lesson 2.
    exercises: () => [],
    points: 1,
  },
  {
    objective: "Recognise the tonic triad: do, mi and sol",
    exercises: (tones) => [melodyExercise(tones, 1, { context: "drone" }), melodyExercise(tones, 3, { missing: 1 }), melodyExercise(tones, 3)],
    points: 1,
  },
  {
    objective: "Hear the octave: do below and do above",
    exercises: (tones) => [
      melodyExercise(tones, 3, { missing: 1 }),
      melodyExercise(tones, 3),
      melodyExercise(tones, 4, { missing: 2 }),
      melodyExercise(tones, 4),
    ],
    points: 1,
  },
  {
    objective: "Hear re and its pull down to do",
    exercises: (tones) => [melodyExercise(tones, 3, { missing: 1 }), melodyExercise(tones, 3)],
    points: 1,
  },
  {
    objective: "Hear the major pentatonic",
    exercises: (tones) => [melodyExercise(tones, 4, { missing: 1 }), melodyExercise(tones, 4), melodyExercise(tones, 1, { context: "drone" })],
    points: 2,
  },
];

/** For lessons 6 to 13, whose one exercise is worth its difficulty. */
const interimObjectives: readonly string[] = [
  "Add fa, the half step above mi",
  "Add ti, the leading tone, to complete the major scale",
  "Add te, the flat seventh",
  "Add me and le, borrowed from the minor",
  "Add fi, the sharp fourth",
  "Add ra, the flat second",
  "Name all twelve degrees after a cadence",
  "Name all twelve degrees over a drone",
];

/** "Fa" for "Level 6 · Fa": the UI puts "Lesson 6 · " in front. */
const levelShortTitle = (level: Level): string => level.title.split(" · ").slice(1).join(" · ") || level.title;

const lessonID = (number: number): string => `scaleDegrees.${number}`;

/** Lesson `number`: the Major keys level's tones and new tones, a core one-note melody after a cadence, and its design. */
function scaleDegreesLesson(level: Level, index: number): Lesson {
  const number = index + 1;
  const id = lessonID(number);
  const title = levelShortTitle(level);
  const tones = makeNoteSet(id, `Lesson ${number} · ${title}`, level.noteSet.notes)!;
  const core = melodyExercise(tones, 1, { context: level.context, core: true });
  const design = designedLessons[index];
  return {
    id,
    title,
    objective: design?.objective ?? interimObjectives[index - designedLessons.length] ?? "",
    tones,
    newTones: level.newNotes,
    exercises: [core, ...(design?.exercises(tones) ?? [])],
    pass: { points: design?.points ?? core.difficulty },
  };
}

const units: readonly CourseUnit[] = [
  { title: "The tonic triad", lessonIDs: [1, 2, 3].map(lessonID) },
  { title: "The pentatonic degrees", lessonIDs: [4, 5].map(lessonID) },
  { title: "The tendency tones", lessonIDs: [6, 7].map(lessonID) },
  { title: "Chromatic degrees", lessonIDs: [8, 9, 10, 11, 12].map(lessonID) },
  { title: "Less help", lessonIDs: [lessonID(13)] },
];

/**
 * The built-in course: today's order of tones, with melodic dictation and the drone from the first lessons.
 * Lessons 1 to 5 are designed; lessons 6 to 13 are one note only until step 8 of the course plan designs them.
 */
export const scaleDegrees: Course = {
  id: "scaleDegrees",
  title: "Scale degrees: major keys",
  description:
    "Name each note of the major scale by how it sounds in the key, adding a note or two each lesson, " +
    "with short melodies to write down and notes over a drone from the start.",
  units,
  lessons: majorKeysPath.levels.map(scaleDegreesLesson),
  planner: defaultPlannerSettings,
};
