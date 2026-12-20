import { SessionHistory, Statistics, defaultPracticeSettings, emptyPathProgress, parsePathProgress, parsePracticeSettings, parseSessionRecord } from "../core";
import type { PathProgress, PracticeSettings, SessionRecord } from "../core";

export const settingsKey = "earTrainer.settings";
export const statisticsKey = "earTrainer.statistics";
export const sessionsKey = "earTrainer.sessions";
export const practiceModeKey = "earTrainer.practiceMode";
export const pathProgressKey = "earTrainer.pathProgress";
export const selectedLevelKey = "earTrainer.selectedLevel";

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

function readPathProgresses(storage: Storage): Record<string, unknown> {
  try {
    const json = readJSON(storage, pathProgressKey);
    return typeof json === "object" && json !== null && !Array.isArray(json) ? (json as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** The progress saved for a path; none if it is missing or malformed. */
export function loadPathProgress(storage: Storage, pathID: string): PathProgress {
  return parsePathProgress(readPathProgresses(storage)[pathID]) ?? emptyPathProgress;
}

/** Saves one path's progress, keeping the other paths'. */
export function savePathProgress(storage: Storage, pathID: string, progress: PathProgress): void {
  writeJSON(storage, pathProgressKey, { ...readPathProgresses(storage), [pathID]: progress });
}

/** The id of the level the learner chose, if any. */
export function loadSelectedLevelID(storage: Storage): string | undefined {
  try {
    const json = readJSON(storage, selectedLevelKey);
    return typeof json === "string" ? json : undefined;
  } catch {
    return undefined;
  }
}

/** Undefined removes the saved choice. */
export function saveSelectedLevelID(storage: Storage, id: string | undefined): void {
  if (id !== undefined) {
    writeJSON(storage, selectedLevelKey, id);
    return;
  }
  try {
    storage.removeItem(selectedLevelKey);
  } catch {
    return;
  }
}
