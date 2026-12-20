import {
  Planner,
  SessionScore,
  arpeggioEvents,
  arpeggioPromptEvents,
  contextEvents,
  coreExercises,
  degreeOf,
  dictation,
  identify,
  melodyShapes,
  noteEvent,
  noteEventEnd,
  practiceKeyboardRange,
  systemRandomSource,
} from "../core";
import type {
  CadenceFrequency,
  Course,
  Exercise,
  ExerciseTypeID,
  Item,
  ItemResult,
  Key,
  KeyContext,
  KeyboardRange,
  NoteEvent,
  NoteResult,
  NoteSet,
  Pitch,
  RandomSource,
  ScaleDegree,
  SessionRecord,
  SessionSettings,
} from "../core";
import { activeExercise } from "./activeExercise";
import type { ActiveExercise } from "./activeExercise";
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

const itemsPerKey = 5;

/** With auto-advance on, the pause after the last sound before the next question. */
export const autoAdvancePause = 1;

/** Questions ask a note set's own notes; a wider target range comes with the levels' later stages. */
const freePracticeTargetRange: KeyboardRange = "oneOctave";

export class PracticeSession extends EventTarget implements PracticeSessionApi {
  score = new SessionScore();
  item: Item;
  litPitches: ReadonlySet<Pitch> = new Set();
  hasStarted = false;
  isFinished = false;
  questionCount: number | null = null;
  questionNumber = 1;
  sessionRecord: SessionRecord | undefined;
  course: Course | undefined;
  passedCourses: Course[] = [];

  private readonly planner: Planner;
  private readonly recorder: SessionRecorder;
  /** The notes the current item was generated from; free practice may change them before the next. */
  private tones: NoteSet;
  private exercise: ActiveExercise;
  private answeredPitches: Pitch[] = [];
  private result: ItemResult | undefined;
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
    this.planner = new Planner(itemsPerKey, random, model.settings.repeatedNotes);
    this.tones = model.noteSet;
    this.exercise = this.makeExercise();
    this.item = this.exercise.next(this.planner);
  }

  get exerciseType(): ExerciseTypeID {
    return this.exercise.type;
  }

  get instruction(): string {
    return this.exercise.instruction;
  }

  /** The pitch that answered a one-note item; undefined for longer items, whose slots show each answer. */
  get answeredPitch(): Pitch | undefined {
    return this.item.expected.length === 1 ? this.answeredPitches[0] : undefined;
  }

  get answerSlots(): (ScaleDegree | undefined)[] {
    return this.item.expected.map((_, index) => {
      const pitch = this.answeredPitches[index];
      return pitch === undefined ? undefined : degreeOf(this.item.key, pitch);
    });
  }

  /** Empty until the item is answered. */
  get noteResults(): readonly NoteResult[] {
    return this.result?.notes ?? [];
  }

  get isAnswered(): boolean {
    return this.result !== undefined;
  }

  get answeredCorrectly(): boolean {
    return this.result?.correct ?? false;
  }

  start(): Promise<void> {
    if (this.hasStarted) return Promise.resolve();
    const { practiceKey, questionCount } = this.model.settings;
    this.hasStarted = true;
    this.questionCount = questionCount;
    this.questionNumber = 1;
    this.score = new SessionScore();
    this.sessionRecord = undefined;
    this.course = this.model.practiceMode === "path" ? this.model.selectedCourse : undefined;
    this.passedCourses = [];
    this.recorder.start();
    this.planner.fixedKey = practiceKey === "random" ? undefined : practiceKey;
    // The question shown before Start, or the last one of the previous session, mustn't
    // count toward the first key, or that key would be cut short.
    this.planner.restart();
    this.promptedKey = undefined;
    this.clearQuestionState();
    this.nextItem();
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
    this.nextItem();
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
    this.playAndDelayAdvance(contextEvents(this.item.key, this.context, this.model.settings.noteDuration));
  }

  replayNote(): void {
    this.countReplay();
    this.playAndDelayAdvance(this.exercise.replayEvents(this.item, this.model.settings.noteDuration));
  }

  /** Plays the I arpeggio of the current key on its own, lighting each key as it sounds. */
  replayArpeggio(): void {
    const arpeggio = arpeggioEvents(this.item.key, this.model.settings.noteDuration);
    this.countReplay();
    this.playAndDelayAdvance(arpeggio);
    this.lightArpeggio(arpeggio);
  }

  /**
   * Fills the next slot of the answer, and grades the item when the last one fills; once answered,
   * keys just sound their note.
   */
  answer(pitch: Pitch): void {
    if (this.isAnswered) {
      this.playPitch(pitch);
      return;
    }
    this.answeredPitches.push(pitch);
    if (this.answeredPitches.length < this.item.expected.length) {
      this.playPitch(pitch);
      return;
    }
    this.gradeAnswer();
  }

  private gradeAnswer(): void {
    const result = this.exercise.grade(this.item, this.answeredPitches);
    this.result = result;
    this.score.record(result.correct);
    for (const { expected, answered } of result.notes) this.model.record(expected, answered);
    this.recordAttempt(result);

    const events = this.exercise.feedbackEvents(this.item, this.model.settings.noteDuration);
    this.cancelLighting();
    this.litPitches = new Set();
    this.playAndDelayAdvance(events);
    this.notify();
    this.light(events, 0, 0);
  }

  /** Clears the last filled slot; nothing happens once the item is answered. */
  deleteLast(): void {
    if (this.isAnswered || this.answeredPitches.length === 0) return;
    this.answeredPitches.pop();
    this.notify();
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
    this.passedCourses.push(...this.model.recordSession(record));
  }

  /** The course's core exercise on the path; undefined in free practice. */
  private get courseExercise(): Exercise | undefined {
    return this.course === undefined ? undefined : coreExercises(this.course)[0];
  }

  /** The exercise's notes on the path; in free practice the learner's set, which may change mid-session. */
  private get noteSet(): NoteSet {
    return this.courseExercise?.params.tones ?? this.model.noteSet;
  }

  /** The exercise's context on the path, whatever the learner's setting. */
  private get context(): KeyContext {
    return this.courseExercise?.params.context ?? this.model.settings.context;
  }

  private countReplay(): void {
    if (!this.isAnswered) this.recorder.replayed();
  }

  private recordAttempt(result: ItemResult): void {
    const { identity, type, difficulty } = this.exercise;
    const previousPart = this.recorder.answered(this.item, result, { identity, type, difficulty }, this.sessionSettings());
    if (previousPart) this.saveRecord(previousPart);
  }

  /** The path asks its course's exercise; free practice asks what the learner chose, with the course's or the learner's context, cadence and range. */
  private makeExercise(): ActiveExercise {
    const { exerciseType, dictationLength, dictationStartOnDo } = this.model.settings;
    const params = { tones: this.tones, context: this.context, cadenceFrequency: this.cadenceFrequency, range: this.targetRange };
    const courseExercise = this.courseExercise;
    if (courseExercise !== undefined) return { ...activeExercise(identify, params), difficulty: courseExercise.difficulty };
    if (exerciseType === "identify") return activeExercise(identify, params);
    return activeExercise(dictation, { ...params, length: dictationLength, shapes: melodyShapes, startOn: dictationStartOnDo ? "do" : "any" });
  }

  private nextItem(): void {
    this.tones = this.noteSet;
    this.planner.repeatedNotes = this.model.settings.repeatedNotes;
    this.exercise = this.makeExercise();
    this.item = this.exercise.next(this.planner);
  }

  private get cadenceFrequency(): CadenceFrequency {
    return this.courseExercise?.params.cadenceFrequency ?? "every";
  }

  private get targetRange(): KeyboardRange {
    return this.courseExercise?.params.range ?? freePracticeTargetRange;
  }

  /** The settings of the current question: its note set, and the key and length the session started with. */
  private sessionSettings(): SessionSettings {
    const { keyboardRange, playKeyArpeggio } = this.model.settings;
    const noteSet = this.tones;
    const { fixedKey } = this.planner;
    return {
      noteSet: { id: noteSet.id, title: noteSet.title, notes: [...noteSet.notes] },
      context: this.context,
      cadenceFrequency: this.cadenceFrequency,
      keyboardRange: practiceKeyboardRange(keyboardRange, noteSet),
      ...(fixedKey === undefined ? {} : { practiceKey: fixedKey }),
      ...(this.questionCount === null ? {} : { questionCount: this.questionCount }),
      playKeyArpeggio,
      ...(this.course === undefined ? {} : { level: this.course.id }),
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
    this.answeredPitches = [];
    this.result = undefined;
  }

  /**
   * Plays the question's prompt. On the first question in a new key, with the setting on, the
   * I arpeggio sounds between the context and the target, lighting each key as it plays.
   */
  private playPrompt(): void {
    const { noteDuration, playKeyArpeggio } = this.model.settings;
    const context = this.context;
    const { key } = this.item;
    const isNewKey = key !== this.promptedKey;
    this.promptedKey = key;
    const withArpeggio = playKeyArpeggio && isNewKey;
    const prompt = this.exercise.promptEvents(this.item, { noteDuration, withArpeggio });
    this.model.player.play(prompt);
    this.recorder.promptPlayed(Math.max(0, ...prompt.map(noteEventEnd)));
    if (withArpeggio) this.lightArpeggio(arpeggioPromptEvents(key, context, noteDuration));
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
