import {
  SessionHistory,
  Statistics,
  builtInCurriculum,
  classicLevels,
  defaultCurriculum,
  defaultPracticeSettings,
  emptyCurriculumProgress,
  emptyPathProgress,
  exerciseIdentityOf,
  majorKeysPath,
  parseCurriculumProgress,
  parsePathProgress,
  parsePracticeSettings,
  parseSessionRecord,
  scaleDegrees,
  scaleDegreesProgressFromClassic,
} from "../core";
import type { CurriculumProgress, ExerciseTypeID, PathProgress, PracticeSettings, SessionRecord } from "../core";
import { isExerciseTypeID } from "../core";

export const settingsKey = "earTrainer.settings";
export const statisticsKey = "earTrainer.statistics";
export const sessionsKey = "earTrainer.sessions";
export const practiceModeKey = "earTrainer.practiceMode";
export const pathProgressKey = "earTrainer.pathProgress";
export const selectedLevelKey = "earTrainer.selectedLevel";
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

/** True if it can't be read, so nothing is written over it. */
function hasItem(storage: Storage, key: string): boolean {
  try {
    return storage.getItem(key) !== null;
  } catch {
    return true;
  }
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

/** The progress saved for a path before curricula; none if it is missing or malformed. Read only to migrate it. */
export function loadPathProgress(storage: Storage, pathID: string): PathProgress {
  return parsePathProgress(readObject(storage, pathProgressKey)[pathID]) ?? emptyPathProgress;
}

/** The id of the level the learner chose before curricula, if any. Read only to migrate it. */
export function loadSelectedLevelID(storage: Storage): string | undefined {
  return readString(storage, selectedLevelKey);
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

/** Whether any progress is saved for the curriculum, even none passed; false if it can't be read. */
function hasCurriculumProgress(storage: Storage, curriculumID: string): boolean {
  return Object.hasOwn(readObject(storage, curriculumProgressKey), curriculumID);
}

/** The id of the curriculum the learner chose, if any. */
export function loadCurriculumID(storage: Storage): string | undefined {
  return readString(storage, curriculumKey);
}

export function saveCurriculumID(storage: Storage, id: string): void {
  writeJSON(storage, curriculumKey, id);
}

/**
 * Whether the learner was on Classic levels before there was a choice: a Classic course passed or exercise mastered,
 * a course chosen from its list, or a session practised on the path.
 */
function wasOnClassicLevels(storage: Storage, history: SessionHistory): boolean {
  const classic = loadCurriculumProgress(storage, classicLevels.id);
  return (
    classic.passedCourseIDs.length > 0 ||
    Object.keys(classic.masteredExercises).length > 0 ||
    loadSelectedCourseID(storage) !== undefined ||
    history.records.some(({ settings }) => settings.level !== undefined || settings.course !== undefined)
  );
}

/**
 * The saved curriculum if it is built in. Otherwise Classic levels for learners who were on it before there was a
 * choice, so nobody is switched silently, and the default, Scale degrees, for everyone else. Saves the answer, so it
 * stays the same after Reset Progress.
 */
export function resolveCurriculumID(storage: Storage, history: SessionHistory): string {
  const saved = loadCurriculumID(storage);
  if (saved !== undefined && builtInCurriculum(saved)) return saved;
  const id = wasOnClassicLevels(storage, history) ? classicLevels.id : defaultCurriculum.id;
  saveCurriculumID(storage, id);
  return id;
}

/**
 * Once, while Scale degrees has no saved progress: carries over the Classic levels courses passed and exercises
 * mastered (see `scaleDegreesProgressFromClassic`). Does nothing for other curricula, or once Scale degrees has progress.
 */
export function seedCurriculumProgress(storage: Storage, curriculumID: string): void {
  if (curriculumID !== scaleDegrees.id || hasCurriculumProgress(storage, curriculumID)) return;
  const classic = loadCurriculumProgress(storage, classicLevels.id);
  saveCurriculumProgress(storage, curriculumID, scaleDegreesProgressFromClassic(classic));
}

/** The exercise types whose one-line introduction the learner has dismissed. */
export function loadIntroducedExerciseTypes(storage: Storage): ExerciseTypeID[] {
  try {
    const json = readJSON(storage, introducedExerciseTypesKey);
    return Array.isArray(json) ? [...new Set(json.filter(isExerciseTypeID))] : [];
  } catch {
    return [];
  }
}

export function saveIntroducedExerciseTypes(storage: Storage, types: readonly ExerciseTypeID[]): void {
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

/** When the newest session with an attempt of the exercise ended, else `now`. */
function lastPractised(identity: string, history: SessionHistory, now: Date): string {
  const sessions = history.records.filter(({ attempts }) => attempts.some(({ exercise }) => exercise === identity));
  return sessions.at(-1)?.endedAt ?? now.toISOString();
}

/** The Major keys levels passed, as Classic levels courses passed with their Identify exercises mastered. */
function classicProgressFromPath(path: PathProgress, history: SessionHistory, now: Date): CurriculumProgress {
  const courses = classicLevels.courses.filter(({ id }) => path.passedLevelIDs.includes(id));
  const masteredExercises: Record<string, string> = {};
  for (const exercise of courses.flatMap(({ exercises }) => exercises)) {
    const identity = exerciseIdentityOf(exercise);
    masteredExercises[identity] = lastPractised(identity, history, now);
  }
  const passedCourseIDs = path.passedLevelIDs.filter((id) => courses.some((course) => course.id === id));
  return { passedCourseIDs, masteredExercises };
}

/**
 * Once, while no curriculum progress is saved: the Major keys path's progress becomes Classic levels' and the chosen
 * level the chosen course. The old keys are left in place.
 */
export function migrateToCurricula(storage: Storage, history: SessionHistory, now: Date): void {
  if (hasItem(storage, curriculumProgressKey)) return;
  const progress = classicProgressFromPath(loadPathProgress(storage, majorKeysPath.id), history, now);
  saveCurriculumProgress(storage, classicLevels.id, progress);
  const levelID = loadSelectedLevelID(storage);
  if (levelID !== undefined && loadSelectedCourseID(storage) === undefined) saveSelectedCourseID(storage, levelID);
}
