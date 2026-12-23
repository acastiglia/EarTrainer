import { majorKeysPath } from "../level";
import type { Level } from "../level";
import { makeNoteSet } from "../noteSet";
import type { NoteSet } from "../noteSet";
import { defaultPlannerSettings, melodyExercise } from "./course";
import type { Course, Curriculum, CurriculumUnit, Exercise } from "./course";

interface CourseDesign {
  objective: string;
  /** The course's exercises after its core one-note melody after a cadence. */
  exercises: (tones: NoteSet) => Exercise[];
  points: number;
}

/**
 * Courses 1 to 5 of the curriculum proposal, every exercise a melody. Courses 2 to 5 also ask melodies with notes filled in, a step between one
 * note and the whole melody. Resolve (course 4) and Complete the I arpeggio
 * (course 2) are on hold. Difficulties are the starting values (see the proposal's "as built" notes); every course
 * still passes on its one-note core exercise alone.
 */
const designedCourses: readonly CourseDesign[] = [
  {
    objective: "Tell do from sol after a cadence",
    // No melodies: with two notes there are only two melodies of each length, and once one note is mastered they
    // would make up most of the course's questions. Melodies start in course 2.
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

/** For courses 6 to 13, whose one exercise is worth its difficulty. */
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

/** "Fa" for "Level 6 · Fa": the UI puts "Course 6 · " in front. */
const levelShortTitle = (level: Level): string => level.title.split(" · ").slice(1).join(" · ") || level.title;

const courseID = (number: number): string => `scaleDegrees.${number}`;

/** Course `number`: the Major keys level's tones and new tones, a core one-note melody after a cadence, and its design. */
function scaleDegreesCourse(level: Level, index: number): Course {
  const number = index + 1;
  const id = courseID(number);
  const title = levelShortTitle(level);
  const tones = makeNoteSet(id, `Course ${number} · ${title}`, level.noteSet.notes)!;
  const core = melodyExercise(tones, 1, { context: level.context, core: true });
  const design = designedCourses[index];
  return {
    id,
    title,
    objective: design?.objective ?? interimObjectives[index - designedCourses.length] ?? "",
    tones,
    newTones: level.newNotes,
    exercises: [core, ...(design?.exercises(tones) ?? [])],
    pass: { points: design?.points ?? core.difficulty },
  };
}

const units: readonly CurriculumUnit[] = [
  { title: "The tonic triad", courseIDs: [1, 2, 3].map(courseID) },
  { title: "The pentatonic degrees", courseIDs: [4, 5].map(courseID) },
  { title: "The tendency tones", courseIDs: [6, 7].map(courseID) },
  { title: "Chromatic degrees", courseIDs: [8, 9, 10, 11, 12].map(courseID) },
  { title: "Less help", courseIDs: [courseID(13)] },
];

/**
 * The built-in curriculum: today's order of tones, with melodic dictation and the drone from the first courses.
 * Courses 1 to 5 are designed; courses 6 to 13 are one note only until step 8 of the curriculum plan designs them.
 */
export const scaleDegrees: Curriculum = {
  id: "scaleDegrees",
  title: "Scale degrees: major keys",
  description:
    "Name each note of the major scale by how it sounds in the key, adding a note or two each course, " +
    "with short melodies to write down and notes over a drone from the start.",
  units,
  courses: majorKeysPath.levels.map(scaleDegreesCourse),
  planner: defaultPlannerSettings,
};
