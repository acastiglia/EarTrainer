import { QuestionGenerator, SessionScore, degreeOf, systemRandomSource } from "../core";
import type { NoteEvent, Pitch, Question, RandomSource } from "../core";
import { changeEvent } from "./contracts";
import type { AppModelApi, PracticeSessionApi } from "./contracts";

export interface Timers {
  set(callback: () => void, seconds: number): unknown;
  clear(handle: unknown): void;
}

export const systemTimers: Timers = {
  set: (callback, seconds) => setTimeout(callback, seconds * 1000),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

const questionsPerKey = 5;

export class PracticeSession extends EventTarget implements PracticeSessionApi {
  readonly score = new SessionScore();
  question: Question;
  answeredPitch: Pitch | undefined;
  litPitches: ReadonlySet<Pitch> = new Set();
  hasStarted = false;

  private readonly generator: QuestionGenerator;
  private lightingHandle: unknown;

  constructor(
    private readonly model: AppModelApi,
    random: RandomSource = systemRandomSource,
    private readonly timers: Timers = systemTimers,
  ) {
    super();
    this.generator = new QuestionGenerator(model.settings.preset, questionsPerKey, random);
    this.question = this.generator.next();
  }

  get isAnswered(): boolean {
    return this.answeredPitch !== undefined;
  }

  get answeredCorrectly(): boolean {
    return this.answeredPitch !== undefined && this.question.isCorrect(this.answeredPitch);
  }

  start(): Promise<void> {
    if (this.hasStarted) return Promise.resolve();
    this.hasStarted = true;
    this.playPrompt();
    this.notify();
    return Promise.resolve();
  }

  next(): void {
    this.cancelLighting();
    this.litPitches = new Set();
    this.answeredPitch = undefined;
    this.generator.preset = this.model.settings.preset;
    this.question = this.generator.next();
    this.playPrompt();
    this.notify();
  }

  replayContext(): void {
    const { context, noteDuration } = this.model.settings;
    this.model.player.play(this.question.contextEvents(context, noteDuration));
  }

  replayNote(): void {
    const { context, noteDuration } = this.model.settings;
    this.model.player.play(this.question.targetEvents(context, noteDuration));
  }

  answer(pitch: Pitch): void {
    if (this.isAnswered) return;
    this.answeredPitch = pitch;
    this.score.record(this.question.isCorrect(pitch));
    this.model.record(this.question.degree, degreeOf(this.question.key, pitch));

    const { context, noteDuration } = this.model.settings;
    const events = this.question.resolutionEvents(context, noteDuration);
    this.model.player.play(events);
    this.notify();
    this.light(events, 0, 0);
  }

  private playPrompt(): void {
    const { context, noteDuration } = this.model.settings;
    this.model.player.play(this.question.promptEvents(context, noteDuration));
  }

  private light(events: readonly NoteEvent[], index: number, elapsed: number): void {
    const event = events[index];
    if (!event) return;
    this.lightingHandle = this.timers.set(() => {
      this.litPitches = new Set(event.pitches);
      this.notify();
      this.light(events, index + 1, event.start);
    }, Math.max(0, event.start - elapsed));
  }

  private cancelLighting(): void {
    if (this.lightingHandle !== undefined) this.timers.clear(this.lightingHandle);
    this.lightingHandle = undefined;
  }

  private notify(): void {
    this.dispatchEvent(new Event(changeEvent));
  }
}
