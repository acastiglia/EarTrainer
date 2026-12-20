import { levelExercise } from "./level";
import type { Level, LevelPath } from "./level";
import type { SessionHistory } from "./sessionHistory";
import type { SessionRecord } from "./sessionRecord";
import { unlockProgress } from "./unlockRule";
import type { UtcOffset } from "./unlockRule";

/**
 * A learner's progress on one path: the levels passed, in the order they were passed. A passed level stays
 * passed, even if the history that passed it is trimmed or later sessions are weaker.
 */
export interface PathProgress {
  readonly passedLevelIDs: readonly string[];
}

export const emptyPathProgress: PathProgress = { passedLevelIDs: [] };

export function isLevelPassed(progress: PathProgress, level: Level): boolean {
  return progress.passedLevelIDs.includes(level.id);
}

/** The first level, in path order, not yet passed; undefined once every level is passed. */
export function suggestedLevel(progress: PathProgress, path: LevelPath): Level | undefined {
  return path.levels.find((level) => !isLevelPassed(progress, level));
}

/**
 * The levels of the session's exercise, in path order, not passed before but whose rule `history` now meets.
 * `history` should already include the session.
 */
export function newlyPassedLevels(
  progress: PathProgress,
  session: SessionRecord,
  path: LevelPath,
  history: SessionHistory,
  utcOffset: UtcOffset,
): Level[] {
  return path.levels.filter(
    (level) =>
      levelExercise(level) === session.exercise &&
      !isLevelPassed(progress, level) &&
      unlockProgress(level, history, utcOffset).isMet,
  );
}

export function passLevels(progress: PathProgress, levels: readonly Level[]): PathProgress {
  const passedLevelIDs = [...progress.passedLevelIDs];
  for (const { id } of levels) {
    if (!passedLevelIDs.includes(id)) passedLevelIDs.push(id);
  }
  return { passedLevelIDs };
}

/** The progress stored as `json`, or undefined unless it is a list of level ids. */
export function parsePathProgress(json: unknown): PathProgress | undefined {
  if (typeof json !== "object" || json === null) return undefined;
  const { passedLevelIDs } = json as Record<string, unknown>;
  if (!Array.isArray(passedLevelIDs) || !passedLevelIDs.every((id) => typeof id === "string")) return undefined;
  return { passedLevelIDs };
}
