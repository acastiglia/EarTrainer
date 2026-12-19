import type { AnswerRecord, Question, ScaleDegree, SessionRecord, SessionSettings } from "../core";

/** Milliseconds since the epoch. */
export type Clock = () => number;

interface Recording {
  startedAt: number;
  exercise?: string;
  settings?: SessionSettings;
  answers: AnswerRecord[];
}

/** Collects a practice session's answers, with their replays and response times, into session records. */
export class SessionRecorder {
  private recording: Recording;
  private replays = 0;
  private promptEndsAt: number;

  constructor(
    private readonly clock: Clock = Date.now,
    private readonly newID: () => string = () => crypto.randomUUID(),
  ) {
    this.recording = { startedAt: clock(), answers: [] };
    this.promptEndsAt = clock();
  }

  start(): void {
    this.recording = { startedAt: this.clock(), answers: [] };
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
   * Records the first answer to a question. If the exercise changed since the last answer, for example
   * after choosing other notes mid-session, returns the session so far, ended early, and starts a new one.
   */
  answered(question: Question, answered: ScaleDegree, exercise: string, settings: SessionSettings): SessionRecord | undefined {
    const now = this.clock();
    const { exercise: recordedExercise } = this.recording;
    const finished = recordedExercise !== undefined && recordedExercise !== exercise ? this.recordUntil(now, true) : undefined;
    if (finished) this.recording = { startedAt: now, answers: [] };
    const seconds = Math.round(Math.max(0, now - this.promptEndsAt) / 100) / 10;
    const { key, degree, octave } = question;
    this.recording.answers.push({ key, degree, octave, answered, replays: this.replays, seconds });
    this.recording.exercise = exercise;
    this.recording.settings = settings;
    return finished;
  }

  /** The session so far; undefined if nothing was answered. */
  finish(endedEarly: boolean): SessionRecord | undefined {
    return this.recordUntil(this.clock(), endedEarly);
  }

  private recordUntil(endedAt: number, endedEarly: boolean): SessionRecord | undefined {
    const { startedAt, exercise, settings, answers } = this.recording;
    if (exercise === undefined || settings === undefined || answers.length === 0) return undefined;
    return {
      id: this.newID(),
      startedAt: new Date(startedAt).toISOString(),
      endedAt: new Date(endedAt).toISOString(),
      exercise,
      settings,
      answers: [...answers],
      endedEarly,
    };
  }
}
