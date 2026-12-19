import { Statistics, defaultPracticeSettings, parsePracticeSettings } from "../core";
import type { PracticeSettings } from "../core";

export const settingsKey = "earTrainer.settings";
export const statisticsKey = "earTrainer.statistics";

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
