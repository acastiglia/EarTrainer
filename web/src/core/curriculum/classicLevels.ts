import { identify } from "../exercises/identify";
import type { IdentifyParams } from "../exercises/identify";
import { majorKeysPath } from "../level";
import type { Level, LevelPath } from "../level";
import { makeNoteSet } from "../noteSet";
import type { NoteSet } from "../noteSet";
import { defaultPlannerSettings } from "./course";
import type { Course, Curriculum, CurriculumUnit } from "./course";

/** Per level id; Scale degrees uses the same objectives for its interim courses 6 onward. */
export const classicObjectives: Readonly<Record<string, string>> = {
  "majorKeys.1": "Tell do from sol after a cadence",
  "majorKeys.2": "Recognise the tonic triad: do, mi and sol",
  "majorKeys.3": "Hear do in both octaves",
  "majorKeys.4": "Add re, the step above do",
  "majorKeys.5": "Add la to complete the major pentatonic",
  "majorKeys.6": "Add fa, the half step above mi",
  "majorKeys.7": "Add ti, the leading tone, to complete the major scale",
  "majorKeys.8": "Add te, the flat seventh",
  "majorKeys.9": "Add me and le, borrowed from the minor",
  "majorKeys.10": "Add fi, the sharp fourth",
  "majorKeys.11": "Add ra, the flat second",
  "majorKeys.12": "Name all twelve degrees after a cadence",
  "majorKeys.13": "Name all twelve degrees over a drone",
};

/** "Fa" for "Level 6 · Fa": the UI puts "Course 6 · " in front. */
export function levelShortTitle(level: Level): string {
  return level.title.split(" · ").slice(1).join(" · ") || level.title;
}

/** The level's notes as the tones of course `number`, titled "Course 6 · Fa", with the course's id. */
export function courseTones(id: string, number: number, title: string, level: Level): NoteSet {
  return makeNoteSet(id, `Course ${number} · ${title}`, level.noteSet.notes)!;
}

/** The stages of the progressive exercises proposal. */
const units: readonly CurriculumUnit[] = [
  { title: "The tonic triad", courseIDs: ["majorKeys.1", "majorKeys.2", "majorKeys.3"] },
  { title: "The pentatonic degrees", courseIDs: ["majorKeys.4", "majorKeys.5"] },
  { title: "The tendency tones", courseIDs: ["majorKeys.6", "majorKeys.7"] },
  { title: "Chromatic degrees", courseIDs: ["majorKeys.8", "majorKeys.9", "majorKeys.10", "majorKeys.11", "majorKeys.12"] },
  { title: "Less help", courseIDs: ["majorKeys.13"] },
];

/** The level as a course with one core exercise, Identify, worth its difficulty, with the title without "Level N · ". */
function levelCourse(level: Level, index: number): Course {
  const title = levelShortTitle(level);
  const tones = courseTones(level.id, index + 1, title, level);
  const params: IdentifyParams = {
    tones,
    context: level.context,
    cadenceFrequency: level.cadenceFrequency,
    range: level.targetRange,
  };
  const difficulty = identify.defaultDifficulty(params);
  return {
    id: level.id,
    title,
    objective: classicObjectives[level.id] ?? "",
    tones,
    newTones: level.newNotes,
    exercises: [{ id: "identify", type: "identify", params, difficulty, core: true }],
    pass: { points: difficulty },
  };
}

function classicCurriculum(path: LevelPath): Curriculum {
  return {
    id: "classic",
    title: "Classic levels",
    description:
      "The original path: one exercise per course, naming the note after a cadence, with a new note or two each course, " +
      "then all twelve over a drone. For learners who want single-note practice only.",
    units,
    courses: path.levels.map(levelCourse),
    planner: defaultPlannerSettings,
  };
}

/** The Major keys path as a curriculum, so a level and its course share an id, notes and an exercise. */
export const classicLevels: Curriculum = classicCurriculum(majorKeysPath);


