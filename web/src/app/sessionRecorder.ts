import type { Attempt, ExerciseTypeID, Item, ItemResult, SessionRecord, SessionSettings } from "../core";

/** Milliseconds since the epoch. */
export type Clock = () => number;

interface Recording {
  startedAt: number;
  exercise?: string;
  settings?: SessionSettings;
  attempts: Attempt[];
}

/** The exercise an item belongs to, as an attempt records it. */
export interface RecordedExercise {
  identity: string;
  type: ExerciseTypeID;
  difficulty: number;
}

/** Collects a practice session's attempts, with their replays and response times, into session records. */
export class SessionRecorder {
  private recording: Recording;
  private replays = 0;
  private promptEndsAt: number;

  constructor(
    private readonly clock: Clock = Date.now,
    private readonly newID: () => string = () => crypto.randomUUID(),
  ) {
    this.recording = { startedAt: clock(), attempts: [] };
    this.promptEndsAt = clock();
  }

  start(): void {
    this.recording = { startedAt: this.clock(), attempts: [] };
  }

  /** Called as a question's prompt starts playing, with its length. */
  promptPlayed(seconds: number): void {
    this.replays = 0;
    this.promptEndsAt = this.clock() + seconds * 1000;
  }

  replayed(): void {
    this.replays += 1;
  }

  /**
   * Records the first answer to an item. `sessionExercise` is the session's exercise identity, the attempt's own unless
   * a lesson mixes exercises. If it changed since the last answer, for example after choosing other notes mid-session,
   * returns the session so far, ended early, and starts a new one.
   */
  answered(
    item: Item,
    result: ItemResult,
    exercise: RecordedExercise,
    settings: SessionSettings,
    sessionExercise: string = exercise.identity,
  ): SessionRecord | undefined {
    const now = this.clock();
    const { exercise: recordedExercise } = this.recording;
    const finished =
      recordedExercise !== undefined && recordedExercise !== sessionExercise ? this.recordUntil(now, true) : undefined;
    if (finished) this.recording = { startedAt: now, attempts: [] };
    const seconds = Math.round(Math.max(0, now - this.promptEndsAt) / 100) / 10;
    this.recording.attempts.push({
      exercise: exercise.identity,
      type: exercise.type,
      difficulty: exercise.difficulty,
      key: item.key,
      given: [...item.given],
      expected: [...item.expected],
      answered: result.notes.map(({ answered }) => answered),
      replays: this.replays,
      seconds,
    });
    this.recording.exercise = sessionExercise;
    this.recording.settings = settings;
    return finished;
  }

  /** The session so far, as if it ended now, without ending it; undefined if nothing was answered. */
  inProgress(): SessionRecord | undefined {
    return this.recordUntil(this.clock(), false);
  }

  /** The session so far; undefined if nothing was answered. */
  finish(endedEarly: boolean): SessionRecord | undefined {
    return this.recordUntil(this.clock(), endedEarly);
  }

  private recordUntil(endedAt: number, endedEarly: boolean): SessionRecord | undefined {
    const { startedAt, exercise, settings, attempts } = this.recording;
    if (exercise === undefined || settings === undefined || attempts.length === 0) return undefined;
    return {
      version: 2,
      id: this.newID(),
      startedAt: new Date(startedAt).toISOString(),
      endedAt: new Date(endedAt).toISOString(),
      exercise,
      settings,
      attempts: [...attempts],
      endedEarly,
    };
  }
}
