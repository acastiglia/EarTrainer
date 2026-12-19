import type { DegreeRecord, NoteEvent, NoteSet, Pitch, PracticeSettings, Question, ScaleDegree, SessionScore, Statistics } from "../core";

export const changeEvent = "change";

export interface Player {
  unlock(): Promise<void>;
  play(events: readonly NoteEvent[]): void;
  stop(): void;
}

export interface AppModelApi extends EventTarget {
  readonly settings: Readonly<PracticeSettings>;
  readonly statistics: Statistics;
  readonly player: Player;
  /** The learner's own note sets, in the order they were made. */
  readonly customNoteSets: readonly NoteSet[];
  /** The note set `settings.noteSetID` names, built-in or custom; Do, Mi, Sol if there is none. */
  readonly noteSet: NoteSet;
  updateSettings(changes: Partial<PracticeSettings>): void;
  /** Adds a custom set, or replaces the one with the same id, and selects it. */
  saveNoteSet(noteSet: NoteSet): void;
  /** Removes a custom set; if it was selected, Do, Mi, Sol is selected instead. */
  deleteNoteSet(id: string): void;
  record(expected: ScaleDegree, answered: ScaleDegree): void;
  resetStatistics(): void;
}

export interface PracticeSessionApi extends EventTarget {
  readonly question: Question;
  readonly score: SessionScore;
  readonly answeredPitch: Pitch | undefined;
  readonly litPitches: ReadonlySet<Pitch>;
  readonly isAnswered: boolean;
  readonly answeredCorrectly: boolean;
  readonly hasStarted: boolean;
  readonly isFinished: boolean;
  readonly questionCount: number | null;
  readonly questionNumber: number;
  start(): Promise<void>;
  next(): void;
  end(): void;
  reset(): void;
  replayContext(): void;
  replayNote(): void;
  replayArpeggio(): void;
  answer(pitch: Pitch): void;
}

export type { DegreeRecord };
