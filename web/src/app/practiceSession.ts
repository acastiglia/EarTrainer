import {
  QuestionGenerator,
  SessionScore,
  arpeggioEvents,
  degreeOf,
  exerciseIdentity,
  noteEvent,
  noteEventEnd,
  practiceKeyboardRange,
  systemRandomSource,
} from "../core";
import type {
  CadenceFrequency,
  Key,
  KeyContext,
  KeyboardRange,
  Level,
  NoteEvent,
  NoteSet,
  Pitch,
  Question,
  RandomSource,
  ScaleDegree,
  SessionRecord,
  SessionSettings,
} from "../core";
import { changeEvent } from "./contracts";
import type { AppModelApi, PracticeSessionApi } from "./contracts";
import { SessionRecorder } from "./sessionRecorder";
import type { Clock } from "./sessionRecorder";

export interface Timers {
  set(callback: () => void, seconds: number): unknown;
  clear(handle: unknown): void;
}

export const systemTimers: Timers = {
  set: (callback, seconds) => setTimeout(callback, seconds * 1000),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

const questionsPerKey = 5;

/** With auto-advance on, the pause after the last sound before the next question. */
export const autoAdvancePause = 1;

/** Questions ask a note set's own notes; a wider target range comes with the levels' later stages. */
const freePracticeTargetRange: KeyboardRange = "oneOctave";

export class PracticeSession extends EventTarget implements PracticeSessionApi {
  score = new SessionScore();
  question: Question;
  answeredPitch: Pitch | undefined;
  litPitches: ReadonlySet<Pitch> = new Set();
  hasStarted = false;
  isFinished = false;
  questionCount: number | null = null;
  questionNumber = 1;
  sessionRecord: SessionRecord | undefined;
  level: Level | undefined;
  passedLevels: Level[] = [];

  private readonly generator: QuestionGenerator;
  private readonly recorder: SessionRecorder;
  private lightingHandle: unknown;
  private advanceHandle: unknown;
  /** The key of the last question whose prompt was played, to spot a key change. */
  private promptedKey: Key | undefined;

  constructor(
    private readonly model: AppModelApi,
    random: RandomSource = systemRandomSource,
    private readonly timers: Timers = systemTimers,
    clock: Clock = Date.now,
  ) {
    super();
    this.recorder = new SessionRecorder(clock);
    this.generator = new QuestionGenerator(model.noteSet, questionsPerKey, random, model.settings.repeatedNotes);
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
    const { practiceKey, questionCount } = this.model.settings;
    this.hasStarted = true;
    this.questionCount = questionCount;
    this.questionNumber = 1;
    this.score = new SessionScore();
    this.sessionRecord = undefined;
    this.level = this.model.practiceMode === "path" ? this.model.selectedLevel : undefined;
    this.passedLevels = [];
    this.recorder.start();
    this.generator.noteSet = this.noteSet;
    this.generator.repeatedNotes = this.model.settings.repeatedNotes;
    this.generator.fixedKey = practiceKey === "random" ? undefined : practiceKey;
    // The question shown before Start, or the last one of the previous session, mustn't
    // count toward the first key, or that key would be cut short.
    this.generator.restart();
    this.promptedKey = undefined;
    this.clearQuestionState();
    this.question = this.generator.next();
    this.playPrompt();
    this.notify();
    return Promise.resolve();
  }

  next(): void {
    if (this.isLastQuestion) {
      this.finish();
      return;
    }
    this.clearQuestionState();
    this.questionNumber += 1;
    this.generator.noteSet = this.noteSet;
    this.generator.repeatedNotes = this.model.settings.repeatedNotes;
    this.question = this.generator.next();
    this.playPrompt();
    this.notify();
  }

  end(): void {
    if (this.hasStarted && !this.isFinished) this.finish();
  }

  reset(): void {
    this.stopPlayback();
    this.hasStarted = false;
    this.isFinished = false;
    this.notify();
  }

  replayContext(): void {
    this.countReplay();
    this.playAndDelayAdvance(this.question.contextEvents(this.context, this.model.settings.noteDuration));
  }

  replayNote(): void {
    this.countReplay();
    this.playAndDelayAdvance(this.question.targetEvents(this.context, this.model.settings.noteDuration));
  }

  /** Plays the I arpeggio of the current key on its own, lighting each key as it sounds. */
  replayArpeggio(): void {
    const arpeggio = arpeggioEvents(this.question.key, this.model.settings.noteDuration);
    this.countReplay();
    this.playAndDelayAdvance(arpeggio);
    this.lightArpeggio(arpeggio);
  }

  /** Grades the first answer to a question; once answered, keys just sound their note. */
  answer(pitch: Pitch): void {
    if (this.isAnswered) {
      this.playPitch(pitch);
      return;
    }
    this.answeredPitch = pitch;
    this.score.record(this.question.isCorrect(pitch));
    const answered = degreeOf(this.question.key, pitch);
    this.model.record(this.question.degree, answered);
    this.recordAnswer(answered);

    const events = this.question.resolutionEvents(this.context, this.model.settings.noteDuration);
    this.cancelLighting();
    this.litPitches = new Set();
    this.playAndDelayAdvance(events);
    this.notify();
    this.light(events, 0, 0);
  }

  private playPitch(pitch: Pitch): void {
    const event = noteEvent([pitch], 0, 1.5 * this.model.settings.noteDuration);
    this.cancelLighting();
    this.playAndDelayAdvance([event]);
    this.litPitches = new Set([pitch]);
    this.notify();
    this.lightingHandle = this.timers.set(() => {
      this.litPitches = new Set();
      this.notify();
    }, event.duration);
  }

  /**
   * Plays events; once the question is answered with auto-advance on, (re)starts the countdown
   * to the next question so it begins a pause after the last sound.
   */
  private playAndDelayAdvance(events: readonly NoteEvent[]): void {
    this.model.player.play(events);
    if (!this.isAnswered || !this.model.settings.autoAdvance) return;
    this.cancelAdvance();
    const end = Math.max(0, ...events.map(noteEventEnd));
    this.advanceHandle = this.timers.set(() => {
      this.advanceHandle = undefined;
      this.next();
    }, end + autoAdvancePause);
  }

  private cancelAdvance(): void {
    if (this.advanceHandle !== undefined) this.timers.clear(this.advanceHandle);
    this.advanceHandle = undefined;
  }

  private get isLastQuestion(): boolean {
    return this.questionCount !== null && this.questionNumber >= this.questionCount;
  }

  private finish(): void {
    this.stopPlayback();
    this.isFinished = true;
    const answeredEveryQuestion = this.questionCount !== null && this.score.answered >= this.questionCount;
    this.sessionRecord = this.recorder.finish(this.questionCount !== null && !answeredEveryQuestion);
    if (this.sessionRecord) this.saveRecord(this.sessionRecord);
    this.notify();
  }

  private saveRecord(record: SessionRecord): void {
    this.passedLevels.push(...this.model.recordSession(record));
  }

  /** The level's notes on the path; in free practice the learner's set, which may change mid-session. */
  private get noteSet(): NoteSet {
    return this.level?.noteSet ?? this.model.noteSet;
  }

  /** The level's context on the path, whatever the learner's setting. */
  private get context(): KeyContext {
    return this.level?.context ?? this.model.settings.context;
  }

  private countReplay(): void {
    if (!this.isAnswered) this.recorder.replayed();
  }

  private recordAnswer(answered: ScaleDegree): void {
    const exercise = exerciseIdentity(this.generator.noteSet, this.context, this.cadenceFrequency, this.targetRange);
    const previousPart = this.recorder.answered(this.question, answered, exercise, this.sessionSettings());
    if (previousPart) this.saveRecord(previousPart);
  }

  private get cadenceFrequency(): CadenceFrequency {
    return this.level?.cadenceFrequency ?? "every";
  }

  private get targetRange(): KeyboardRange {
    return this.level?.targetRange ?? freePracticeTargetRange;
  }

  /** The settings of the current question: its note set, and the key and length the session started with. */
  private sessionSettings(): SessionSettings {
    const { keyboardRange, playKeyArpeggio } = this.model.settings;
    const { noteSet, fixedKey } = this.generator;
    return {
      noteSet: { id: noteSet.id, title: noteSet.title, notes: [...noteSet.notes] },
      context: this.context,
      cadenceFrequency: this.cadenceFrequency,
      keyboardRange: practiceKeyboardRange(keyboardRange, noteSet),
      ...(fixedKey === undefined ? {} : { practiceKey: fixedKey }),
      ...(this.questionCount === null ? {} : { questionCount: this.questionCount }),
      playKeyArpeggio,
      ...(this.level === undefined ? {} : { level: this.level.id }),
    };
  }

  private stopPlayback(): void {
    this.model.player.stop();
    this.clearQuestionState();
  }

  private clearQuestionState(): void {
    this.cancelAdvance();
    this.cancelLighting();
    this.litPitches = new Set();
    this.answeredPitch = undefined;
  }

  /**
   * Plays the question's prompt. On the first question in a new key, with the setting on, the
   * I arpeggio sounds between the context and the target, lighting each key as it plays.
   */
  private playPrompt(): void {
    const { noteDuration, playKeyArpeggio } = this.model.settings;
    const context = this.context;
    const isNewKey = this.question.key !== this.promptedKey;
    this.promptedKey = this.question.key;
    const withArpeggio = playKeyArpeggio && isNewKey;
    const prompt = this.question.promptEvents(context, noteDuration, withArpeggio);
    this.model.player.play(prompt);
    this.recorder.promptPlayed(Math.max(0, ...prompt.map(noteEventEnd)));
    if (withArpeggio) this.lightArpeggio(this.question.arpeggioPromptEvents(context, noteDuration));
  }

  /** Lights each arpeggio note as it sounds, then clears the keys when it ends. */
  private lightArpeggio(arpeggio: readonly NoteEvent[]): void {
    this.cancelLighting();
    const end = Math.max(...arpeggio.map(noteEventEnd));
    this.light([...arpeggio, noteEvent([], end, 0)], 0, 0);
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
