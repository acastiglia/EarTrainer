import { emptyPathProgress, levelInPath, majorKeysPath, newlyPassedLevels, passLevels, suggestedLevel } from "../core";
import type { Level, LevelPath, PathProgress, SessionHistory, SessionRecord, UtcOffset } from "../core";
import {
  loadPathProgress,
  loadPracticeMode,
  loadSelectedLevelID,
  savePathProgress,
  savePracticeMode,
  saveSelectedLevelID,
} from "./storage";
import type { PracticeMode } from "./storage";

/**
 * The learner's place on the built-in path, saved as it changes: path or free practice, the levels passed,
 * and the level chosen from the list, if any. Without a choice the selection follows the suggested level.
 */
export class PracticePath {
  readonly path: LevelPath = majorKeysPath;
  private _mode: PracticeMode;
  private _progress: PathProgress;
  private chosenLevelID: string | undefined;

  constructor(private readonly storage: Storage) {
    this._mode = loadPracticeMode(storage);
    this._progress = loadPathProgress(storage, this.path.id);
    this.chosenLevelID = loadSelectedLevelID(storage);
  }

  get mode(): PracticeMode {
    return this._mode;
  }

  get progress(): PathProgress {
    return this._progress;
  }

  get suggestedLevel(): Level | undefined {
    return suggestedLevel(this._progress, this.path);
  }

  /** The chosen level, else the suggested one, else, with every level passed, the last. */
  get selectedLevel(): Level {
    const chosen = this.chosenLevelID === undefined ? undefined : levelInPath(this.path, this.chosenLevelID);
    return chosen ?? this.suggestedLevel ?? this.path.levels[this.path.levels.length - 1];
  }

  setMode(mode: PracticeMode): void {
    this._mode = mode;
    savePracticeMode(this.storage, mode);
  }

  /** Choosing the suggested level follows the suggestion again. An id not on the path is ignored. */
  selectLevel(id: string): void {
    if (!levelInPath(this.path, id)) return;
    this.setChosenLevelID(id === this.suggestedLevel?.id ? undefined : id);
  }

  /**
   * Passes the levels whose rule `history`, which already holds `record`, now meets, with the earlier levels
   * they include, and returns them.
   * Passing the chosen level makes the selection follow the suggestion again.
   */
  recordSession(record: SessionRecord, history: SessionHistory, utcOffset: UtcOffset): Level[] {
    const passed = newlyPassedLevels(this._progress, record, this.path, history, utcOffset);
    if (passed.length === 0) return passed;
    this._progress = passLevels(this._progress, passed);
    savePathProgress(this.storage, this.path.id, this._progress);
    if (passed.some(({ id }) => id === this.chosenLevelID)) this.setChosenLevelID(undefined);
    return passed;
  }

  /** Forgets the levels passed and the chosen level, keeping the mode. */
  reset(): void {
    this._progress = emptyPathProgress;
    savePathProgress(this.storage, this.path.id, this._progress);
    this.setChosenLevelID(undefined);
  }

  private setChosenLevelID(id: string | undefined): void {
    this.chosenLevelID = id;
    saveSelectedLevelID(this.storage, id);
  }
}
