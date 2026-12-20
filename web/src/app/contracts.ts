import type {
  DegreeRecord,
  ExerciseTypeID,
  Item,
  NoteResult,
  Level,
  LevelPath,
  NoteEvent,
  NoteSet,
  PathProgress,
  Pitch,
  PracticeSettings,
  ScaleDegree,
  SessionHistory,
  SessionRecord,
  SessionScore,
  Statistics,
  UnlockProgress,
} from "../core";
import type { PracticeMode } from "./storage";

export const changeEvent = "change";

export interface Player {
  unlock(): Promise<void>;
  play(events: readonly NoteEvent[]): void;
  stop(): void;
}

export interface AppModelApi extends EventTarget {
  readonly settings: Readonly<PracticeSettings>;
  readonly statistics: Statistics;
  readonly sessionHistory: SessionHistory;
  readonly player: Player;
  /** The learner's own note sets, in the order they were made. */
  readonly customNoteSets: readonly NoteSet[];
  /** The note set `settings.noteSetID` names, built-in or custom; Do, Mi, Sol if there is none. */
  readonly noteSet: NoteSet;
  readonly practiceMode: PracticeMode;
  readonly levelPath: LevelPath;
  readonly pathProgress: PathProgress;
  /** The first level not yet passed; undefined once every level is passed. */
  readonly suggestedLevel: Level | undefined;
  /** The level a path session practises: the one chosen from the list, else the suggested one. */
  readonly selectedLevel: Level;
  updateSettings(changes: Partial<PracticeSettings>): void;
  setPracticeMode(mode: PracticeMode): void;
  /** Choosing the suggested level makes the selection follow the suggestion again. */
  selectLevel(id: string): void;
  /** How the level stands against its unlock rule, in the learner's time zone. */
  unlockProgress(level: Level): UnlockProgress;
  /** Adds a custom set, or replaces the one with the same id, and selects it. */
  saveNoteSet(noteSet: NoteSet): void;
  /** Removes a custom set; if it was selected, Do, Mi, Sol is selected instead. */
  deleteNoteSet(id: string): void;
  record(expected: ScaleDegree, answered: ScaleDegree): void;
  /** Adds a finished session to the history and saves it; returns the path levels it newly passes. */
  recordSession(record: SessionRecord): Level[];
  /** Clears the lifetime statistics, the session history and the path progress. */
  resetStatistics(): void;
}

export interface PracticeSessionApi extends EventTarget {
  /** The current item. */
  readonly item: Item;
  readonly exerciseType: ExerciseTypeID;
  /** What the learner is asked to do, such as "Write down the 3-note melody". */
  readonly instruction: string;
  readonly score: SessionScore;
  /** The pitch that answered a one-note item; undefined for longer items, whose answers are in `answerSlots`. */
  readonly answeredPitch: Pitch | undefined;
  /** One per expected note: the degree of the pitch played into the slot, or undefined while empty. */
  readonly answerSlots: readonly (ScaleDegree | undefined)[];
  /** One per expected note once the item is answered; empty before. */
  readonly noteResults: readonly NoteResult[];
  readonly litPitches: ReadonlySet<Pitch>;
  readonly isAnswered: boolean;
  readonly answeredCorrectly: boolean;
  readonly hasStarted: boolean;
  readonly isFinished: boolean;
  readonly questionCount: number | null;
  readonly questionNumber: number;
  /** The finished session's record; undefined until it finishes, or if nothing was answered. */
  readonly sessionRecord: SessionRecord | undefined;
  /** The path level the session practises; undefined in free practice. */
  readonly level: Level | undefined;
  /** The path levels the session passed. */
  readonly passedLevels: readonly Level[];
  start(): Promise<void>;
  next(): void;
  end(): void;
  reset(): void;
  replayContext(): void;
  replayNote(): void;
  replayArpeggio(): void;
  answer(pitch: Pitch): void;
  /** Clears the last filled slot; does nothing when none is filled or the item is answered. */
  deleteLast(): void;
}

export type { DegreeRecord };
