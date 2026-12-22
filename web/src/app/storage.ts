import {
  SessionHistory,
  Statistics,
  builtInCurriculum,
  defaultCurriculum,
  defaultPracticeSettings,
  emptyCurriculumProgress,
  parseCurriculumProgress,
  parsePracticeSettings,
  parseSessionRecord,
} from "../core";
import type { CurriculumProgress, IntroductionID, PracticeSettings, SessionRecord } from "../core";
import { isIntroductionID } from "../core";

export const settingsKey = "earTrainer.settings";
export const statisticsKey = "earTrainer.statistics";
export const sessionsKey = "earTrainer.sessions";
export const practiceModeKey = "earTrainer.practiceMode";
export const curriculumProgressKey = "earTrainer.curriculumProgress";
export const curriculumKey = "earTrainer.curriculum";
export const selectedCourseKey = "earTrainer.selectedCourse";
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

/** The progress saved for a curriculum; none if it is missing or malformed. */
export function loadCurriculumProgress(storage: Storage, curriculumID: string): CurriculumProgress {
  return parseCurriculumProgress(readObject(storage, curriculumProgressKey)[curriculumID]) ?? emptyCurriculumProgress;
}

/** Saves one curriculum's progress, keeping the other curricula's. */
export function saveCurriculumProgress(storage: Storage, curriculumID: string, progress: CurriculumProgress): void {
  writeJSON(storage, curriculumProgressKey, { ...readObject(storage, curriculumProgressKey), [curriculumID]: progress });
}

/** Forgets every curriculum's progress. */
export function clearCurriculumProgress(storage: Storage): void {
  writeJSON(storage, curriculumProgressKey, {});
}

/** The id of the curriculum the learner chose, if any. */
export function loadCurriculumID(storage: Storage): string | undefined {
  return readString(storage, curriculumKey);
}

export function saveCurriculumID(storage: Storage, id: string): void {
  writeJSON(storage, curriculumKey, id);
}

/** The saved curriculum if it is built in, else the default, Scale degrees. */
export function resolveCurriculumID(storage: Storage): string {
  const saved = loadCurriculumID(storage);
  return saved !== undefined && builtInCurriculum(saved) ? saved : defaultCurriculum.id;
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

/** The id of the course the learner chose, if any. */
export function loadSelectedCourseID(storage: Storage): string | undefined {
  return readString(storage, selectedCourseKey);
}

/** Undefined removes the saved choice. */
export function saveSelectedCourseID(storage: Storage, id: string | undefined): void {
  writeOrRemove(storage, selectedCourseKey, id);
}
