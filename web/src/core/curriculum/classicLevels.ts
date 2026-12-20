import { identify } from "../exercises/identify";
import type { IdentifyParams } from "../exercises/identify";
import { majorKeysPath } from "../level";
import type { Level, LevelPath } from "../level";
import { defaultPlannerSettings } from "./course";
import type { Course, Curriculum, CurriculumUnit } from "./course";

const objectives: Readonly<Record<string, string>> = {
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

/** The stages of the progressive exercises proposal. */
const units: readonly CurriculumUnit[] = [
  { title: "The tonic triad", courseIDs: ["majorKeys.1", "majorKeys.2", "majorKeys.3"] },
  { title: "The pentatonic degrees", courseIDs: ["majorKeys.4", "majorKeys.5"] },
  { title: "The tendency tones", courseIDs: ["majorKeys.6", "majorKeys.7"] },
  { title: "Chromatic degrees", courseIDs: ["majorKeys.8", "majorKeys.9", "majorKeys.10", "majorKeys.11", "majorKeys.12"] },
  { title: "Less help", courseIDs: ["majorKeys.13"] },
];

/** The level as a course with one core exercise, Identify, worth its difficulty. */
function levelCourse(level: Level): Course {
  const params: IdentifyParams = {
    tones: level.noteSet,
    context: level.context,
    cadenceFrequency: level.cadenceFrequency,
    range: level.targetRange,
  };
  const difficulty = identify.defaultDifficulty(params);
  return {
    id: level.id,
    title: level.title,
    objective: objectives[level.id] ?? "",
    tones: level.noteSet,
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
      "One exercise per level: name the note after a cadence, with a new note or two each level, then all twelve over a drone.",
    units,
    courses: path.levels.map(levelCourse),
    planner: defaultPlannerSettings,
  };
}

/** The Major keys path as a curriculum, so a level and its course share an id, a title and an exercise. */
export const classicLevels: Curriculum = classicCurriculum(majorKeysPath);

export const builtInCurricula: readonly Curriculum[] = [classicLevels];

export function builtInCurriculum(id: string): Curriculum | undefined {
  return builtInCurricula.find((curriculum) => curriculum.id === id);
}
