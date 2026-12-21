import { majorKeysPath } from "../level";
import type { Level } from "../level";
import type { NoteSet } from "../noteSet";
import { classicObjectives, courseTones, levelShortTitle } from "./classicLevels";
import { defaultPlannerSettings, exerciseIdentityOf, melodyExercise } from "./course";
import type { Course, Curriculum, CurriculumUnit, Exercise } from "./course";
import type { CurriculumProgress } from "./curriculumProgress";

interface CourseDesign {
  objective: string;
  /** The course's exercises after its core one-note melody after a cadence. */
  exercises: (tones: NoteSet) => Exercise[];
  points: number;
}

/**
 * Courses 1 to 5 of the curriculum proposal, every exercise a melody. Resolve (course 4) and Complete the I arpeggio
 * (course 2) are on hold. Difficulties are the starting values (see the proposal's "as built" notes); every course
 * still passes on its one-note core exercise alone.
 */
const designedCourses: readonly CourseDesign[] = [
  {
    objective: "Tell do from sol after a cadence",
    exercises: (tones) => [melodyExercise(tones, 2), melodyExercise(tones, 3)],
    points: 1,
  },
  {
    objective: "Recognise the tonic triad: do, mi and sol",
    exercises: (tones) => [melodyExercise(tones, 1, { context: "drone" }), melodyExercise(tones, 3, { startOn: "do" })],
    points: 1,
  },
  {
    objective: "Hear the octave: do below and do above",
    exercises: (tones) => [melodyExercise(tones, 3), melodyExercise(tones, 4)],
    points: 1,
  },
  {
    objective: "Hear re and its pull down to do",
    exercises: (tones) => [melodyExercise(tones, 3)],
    points: 1,
  },
  {
    objective: "Hear the major pentatonic",
    exercises: (tones) => [melodyExercise(tones, 4), melodyExercise(tones, 1, { context: "drone" })],
    points: 2,
  },
];

const courseID = (number: number): string => `scaleDegrees.${number}`;

/** Course `number`: the Major keys level's tones and new tones, a core one-note melody after a cadence, and its design. */
function scaleDegreesCourse(level: Level, index: number): Course {
  const number = index + 1;
  const id = courseID(number);
  const title = levelShortTitle(level);
  const tones = courseTones(id, number, title, level);
  const core = melodyExercise(tones, 1, { context: level.context, core: true });
  const design = designedCourses[index];
  return {
    id,
    title,
    objective: design?.objective ?? classicObjectives[level.id] ?? "",
    tones,
    newTones: level.newNotes,
    exercises: [core, ...(design?.exercises(tones) ?? [])],
    // Interim courses 6 onward: one note only, worth its difficulty, as in Classic levels, until step 8 designs them.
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
 * Courses 1 to 5 are designed; courses 6 to 13 are, for now, Classic levels 6 to 13 (one note only, the same
 * exercises, so mastery is shared), until step 8 of the curriculum plan designs them.
 */
export const scaleDegrees: Curriculum = {
  id: "scaleDegrees",
  title: "Scale degrees: major keys",
  description:
    "Name each note of the major scale by how it sounds in the key, adding a note or two each course, " +
    "with short melodies to write down and notes over a drone from the start. Recommended.",
  units,
  courses: majorKeysPath.levels.map(scaleDegreesCourse),
  planner: defaultPlannerSettings,
};

/**
 * The Scale degrees course that Classic levels course `classicID` maps to: `majorKeys.N` to `scaleDegrees.N`. The
 * proposal maps N up to 12 and makes level 13 the drone exercise of course 12; while course 13 is the interim copy of
 * Classic level 13, level 13 maps to course 13. Step 8 changes that.
 */
export function scaleDegreesCourseForClassic(classicID: string): string | undefined {
  const match = /^majorKeys\.(\d+)$/.exec(classicID);
  const number = Number(match?.[1]);
  return number >= 1 && number <= scaleDegrees.courses.length ? courseID(number) : undefined;
}

/**
 * Scale degrees progress carried over from Classic levels: each passed Classic course mapped by
 * `scaleDegreesCourseForClassic`, in the order passed, and the mastered exercises that Scale degrees also has, with
 * their times. Exercises are the same by identity, so nothing else needs mapping. Applying it twice gives the same.
 */
export function scaleDegreesProgressFromClassic(classic: CurriculumProgress): CurriculumProgress {
  const passedCourseIDs = [
    ...new Set(classic.passedCourseIDs.map(scaleDegreesCourseForClassic).filter((id): id is string => id !== undefined)),
  ];
  const identities = new Set(scaleDegrees.courses.flatMap(({ exercises }) => exercises.map(exerciseIdentityOf)));
  const masteredExercises = Object.fromEntries(
    Object.entries(classic.masteredExercises).filter(([identity]) => identities.has(identity)),
  );
  return { passedCourseIDs, masteredExercises };
}
