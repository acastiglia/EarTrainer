import {
  SessionHistory,
  Statistics,
  defaultPracticeSettings,
  emptyCourseProgress,
  parseCourseProgress,
  parsePracticeSettings,
  parseSessionRecord,
} from "../core";
import type { CourseProgress, IntroductionID, PracticeSettings, SessionRecord } from "../core";
import { isIntroductionID } from "../core";

export const settingsKey = "earTrainer.settings";
export const statisticsKey = "earTrainer.statistics";
export const sessionsKey = "earTrainer.sessions";
export const practiceModeKey = "earTrainer.practiceMode";
export const courseProgressKey = "earTrainer.courseProgress";
export const courseKey = "earTrainer.course";
export const selectedLessonKey = "earTrainer.selectedLesson";
/** The keys used until 23 Dec 2026, when a curriculum became a course and a course became a lesson. */
const oldProgressKey = "earTrainer.curriculumProgress";
const oldCourseKey = "earTrainer.curriculum";
/** Holds a lesson, despite its name. */
const oldLessonKey = "earTrainer.selectedCourse";
export const introducedExerciseTypesKey = "earTrainer.introducedExerciseTypes";

/** Practising the levels of a path, or any note set with the learner's own settings. */
export type PracticeMode = "path" | "free";

function readJSON(storage: Storage, key: string): unknown {
  const text = storage.getItem(key);
  return text === null ? undefined : JSON.parse(text);
}

function writeJSON(storage: Storage, key: string, value: unknown): void {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}

export function loadSettings(storage: Storage): PracticeSettings {
  try {
    return parsePracticeSettings(readJSON(storage, settingsKey));
  } catch {
    return { ...defaultPracticeSettings };
  }
}

export function saveSettings(storage: Storage, settings: PracticeSettings): void {
  writeJSON(storage, settingsKey, settings);
}

export function loadStatistics(storage: Storage): Statistics {
  try {
    const json = readJSON(storage, statisticsKey);
    return json === undefined ? new Statistics() : Statistics.fromJSON(json as ReturnType<Statistics["toJSON"]>);
  } catch {
    return new Statistics();
  }
}

export function saveStatistics(storage: Storage, statistics: Statistics): void {
  writeJSON(storage, statisticsKey, statistics.toJSON());
}

/** The saved history, skipping any record that is malformed. */
export function loadSessionHistory(storage: Storage): SessionHistory {
  let json: unknown;
  try {
    json = readJSON(storage, sessionsKey);
  } catch {
    return new SessionHistory();
  }
  const entries: unknown[] = Array.isArray(json) ? json : [];
  const records = entries.map(parseSessionRecord).filter((record): record is SessionRecord => record !== undefined);
  return new SessionHistory(records);
}

export function saveSessionHistory(storage: Storage, history: SessionHistory): void {
  writeJSON(storage, sessionsKey, history.records);
}

/** Path unless free practice was saved, so new learners start on the path. */
export function loadPracticeMode(storage: Storage): PracticeMode {
  try {
    return readJSON(storage, practiceModeKey) === "free" ? "free" : "path";
  } catch {
    return "path";
  }
}

export function savePracticeMode(storage: Storage, mode: PracticeMode): void {
  writeJSON(storage, practiceModeKey, mode);
}

/** The object saved under `key`, or an empty one if it is missing or isn't an object. */
function readObject(storage: Storage, key: string): Record<string, unknown> {
  try {
    const json = readJSON(storage, key);
    return typeof json === "object" && json !== null && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function readString(storage: Storage, key: string): string | undefined {
  try {
    const json = readJSON(storage, key);
    return typeof json === "string" ? json : undefined;
  } catch {
    return undefined;
  }
}

/** Undefined removes the saved value. */
function writeOrRemove(storage: Storage, key: string, value: string | undefined): void {
  if (value !== undefined) {
    writeJSON(storage, key, value);
    return;
  }
  try {
    storage.removeItem(key);
  } catch {
    return;
  }
}

/** Moves what is saved under the keys from before the rename to courses and lessons; data under the new keys wins. */
export function migrateRenamedKeys(storage: Storage): void {
  moveKey(storage, oldProgressKey, courseProgressKey, () =>
    Object.fromEntries(
      Object.entries(readObject(storage, oldProgressKey)).map(([courseID, saved]) => {
        const { passedCourseIDs, masteredExercises } = (saved ?? {}) as Record<string, unknown>;
        return [courseID, { passedLessonIDs: passedCourseIDs, masteredExercises }];
      }),
    ),
  );
  moveKey(storage, oldCourseKey, courseKey, () => readString(storage, oldCourseKey));
  moveKey(storage, oldLessonKey, selectedLessonKey, () => readString(storage, oldLessonKey));
}

/** Saves `convert()` under `newKey`, unless it is undefined or `newKey` is taken; drops `oldKey` once that is saved. */
function moveKey(storage: Storage, oldKey: string, newKey: string, convert: () => unknown): void {
  if (storage.getItem(oldKey) === null) return;
  if (storage.getItem(newKey) === null) {
    const value = convert();
    if (value !== undefined) {
      writeJSON(storage, newKey, value);
      if (storage.getItem(newKey) === null) return;
    }
  }
  storage.removeItem(oldKey);
}

/** The progress saved for a course; none if it is missing or malformed. */
export function loadCourseProgress(storage: Storage, courseID: string): CourseProgress {
  return parseCourseProgress(readObject(storage, courseProgressKey)[courseID]) ?? emptyCourseProgress;
}

/** Saves one course's progress, keeping the other courses'. */
export function saveCourseProgress(storage: Storage, courseID: string, progress: CourseProgress): void {
  writeJSON(storage, courseProgressKey, { ...readObject(storage, courseProgressKey), [courseID]: progress });
}

/** Forgets every course's progress. */
export function clearCourseProgress(storage: Storage): void {
  writeJSON(storage, courseProgressKey, {});
}

/** The id of the course the learner chose, if any. */
export function loadCourseID(storage: Storage): string | undefined {
  return readString(storage, courseKey);
}

export function saveCourseID(storage: Storage, id: string): void {
  writeJSON(storage, courseKey, id);
}

/** The saved id of the Classic levels course, removed on 23 Dec 2026. */
const classicCourseID = "classic";

/**
 * Moves what was mastered on the removed Classic levels course to `courseID`, whose lessons share its
 * exercises. Exercises mastered on both keep `courseID`'s time. The lessons this passes are left to the check of
 * the history on load.
 */
export function carryOverClassicProgress(storage: Storage, courseID: string): void {
  const { [classicCourseID]: saved, ...others } = readObject(storage, courseProgressKey);
  if (saved === undefined) return;
  const classic = parseCourseProgress(saved) ?? emptyCourseProgress;
  const progress = parseCourseProgress(others[courseID]) ?? emptyCourseProgress;
  const masteredExercises = { ...classic.masteredExercises, ...progress.masteredExercises };
  writeJSON(storage, courseProgressKey, { ...others, [courseID]: { ...progress, masteredExercises } });
}

/** The exercise types, and ways of asking them, whose one-line introduction the learner has dismissed. */
export function loadIntroducedExerciseTypes(storage: Storage): IntroductionID[] {
  try {
    const json = readJSON(storage, introducedExerciseTypesKey);
    return Array.isArray(json) ? [...new Set(json.filter(isIntroductionID))] : [];
  } catch {
    return [];
  }
}

export function saveIntroducedExerciseTypes(storage: Storage, types: readonly IntroductionID[]): void {
  writeJSON(storage, introducedExerciseTypesKey, types);
}

/** The id of the lesson the learner chose, if any. */
export function loadSelectedLessonID(storage: Storage): string | undefined {
  return readString(storage, selectedLessonKey);
}

/** Undefined removes the saved choice. */
export function saveSelectedLessonID(storage: Storage, id: string | undefined): void {
  writeOrRemove(storage, selectedLessonKey, id);
}
