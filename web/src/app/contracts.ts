import type { DegreeRecord, NoteEvent, Pitch, PracticeSettings, Question, ScaleDegree, SessionScore, Statistics } from "../core";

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
  updateSettings(changes: Partial<PracticeSettings>): void;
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
