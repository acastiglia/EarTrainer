import {
  Planner,
  SessionHistory,
  SessionScore,
  arpeggioEvents,
  arpeggioPromptEvents,
  contextEvents,
  coreExercises,
  defaultPlannerSettings,
  degreeOf,
  degreeWeights,
  dictation,
  droneLevel,
  dronePitches,
  exerciseChoices,
  exerciseIdentityOf,
  identityWithContext,
  keyContexts,
  randomElement,
  newDegrees,
  noteEvent,
  noteEventEnd,
  practiceKeyboardRange,
  blankPositions,
  heardNotes,
  notePitch,
  shiftedEvent,
  systemRandomSource,
} from "../core";
import type {
  CadenceFrequency,
  Lesson,
  DegreeWeighting,
  Exercise,
  ExerciseChoice,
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
import { activeExercise, lessonActiveExercise } from "./activeExercise";
import type { ActiveExercise } from "./activeExercise";
import { changeEvent } from "./contracts";
import type { AppModelApi, MelodySlot, PracticeSessionApi } from "./contracts";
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

/** With auto-advance on, the pause after the last sound before the next question. */
export const autoAdvancePause = 1;

/** The pause between the key that completes a wrong answer and the feedback. */
export const lastNotePause = 0.3;

/** Questions ask a note set's own notes; a wider target range comes with the levels' later stages. */
const freePracticeTargetRange: KeyboardRange = "oneOctave";

export class PracticeSession extends EventTarget implements PracticeSessionApi {
  score = new SessionScore();
  item: Item;
  litPitches: ReadonlySet<Pitch> = new Set();
  /** The position in the melody sounding now, lit in the answer slots; undefined between notes. */
  playingSlot: number | undefined;
  isIntroducingKey = false;
  hasStarted = false;
  isFinished = false;
  questionCount: number | null = null;
  questionNumber = 1;
  sessionRecord: SessionRecord | undefined;
  lesson: Lesson | undefined;
  passedLessons: Lesson[] = [];
  masteredExercises: Exercise[] = [];

  /** The id of the lesson's course, kept from the start of the session. */
  private courseID: string | undefined;
  private readonly planner: Planner;
  private readonly recorder: SessionRecorder;
  /** The lesson exercise of the current block; undefined in free practice. */
  private choice: ExerciseChoice | undefined;
  /** The notes the current item was generated from; free practice may change them before the next. */
  private tones: NoteSet;
  private exercise: ActiveExercise;
  private answeredPitches: Pitch[] = [];
  private result: ItemResult | undefined;
  private lightingHandle: unknown;
  private slotLightingHandle: unknown;
  private introductionHandle: unknown;
  /** For a melody with notes filled in, how many of its notes the learner has played. */
  private melodyPosition = 0;
  private advanceHandle: unknown;
  /** The key of the last question whose prompt was played, to spot a key change. */
  private promptedKey: Key | undefined;
  /** Free practice's context for the current block: the setting's, or with "random", one drawn per block. */
  private freeContext: KeyContext;
  /** The key of the drone sounding, if any. It sounds from a drone question's prompt until a question in another key or context, or the end. */
  private droneKey: Key | undefined;
  /** The context of the question whose prompt was played. */
  private promptedContext: KeyContext | undefined;

  constructor(
    private readonly model: AppModelApi,
    private readonly random: RandomSource = systemRandomSource,
    private readonly timers: Timers = systemTimers,
    private readonly clock: Clock = Date.now,
  ) {
    super();
    this.freeContext = model.settings.context === "random" ? "cadence" : model.settings.context;
    this.recorder = new SessionRecorder(clock);
    this.planner = new Planner(defaultPlannerSettings.blockLength, random, model.settings.repeatedNotes);
    this.tones = model.noteSet;
    this.exercise = this.makeExercise();
    this.item = this.exercise.next(this.planner, this.degreeWeights());
  }

  get exerciseType(): ExerciseTypeID {
    return this.exercise.type;
  }

  get instruction(): string {
    return this.exercise.instruction;
  }

  get lessonExercise(): Exercise | undefined {
    return this.choice?.exercise;
  }

  get isStretch(): boolean {
    return this.choice?.status === "stretch";
  }

  /** The pitch that answered a one-note item; undefined for longer items, whose slots show each answer. */
  get answeredPitch(): Pitch | undefined {
    return heardNotes(this.item).length === 1 ? this.answeredPitches[0] : undefined;
  }

  /** For a melody with notes filled in, the slot whose key the learner plays next, until it is answered. */
  get waitingSlot(): number | undefined {
    const isPlaying = this.hasStarted && !this.isFinished && !this.isAnswered;
    return isPlaying && this.isFillIn ? this.melodyPosition : undefined;
  }

  /** Whether the melody's prompt, replay or feedback is playing, the key context before it included. */
  get isMelodyPlaying(): boolean {
    return this.playingSlot !== undefined || this.slotLightingHandle !== undefined;
  }

  /** Each note of the melody in order: the given note, or the index of the blank in `answerSlots`. */
  get melodySlots(): readonly MelodySlot[] {
    const blanks = blankPositions(this.item);
    return heardNotes(this.item).map((note, position) => {
      const blank = blanks.indexOf(position);
      return blank === -1 ? { given: note } : { blank };
    });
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
    this.lesson = this.model.practiceMode === "path" ? this.model.selectedLesson : undefined;
    this.courseID = this.model.course.id;
    this.passedLessons = [];
    this.masteredExercises = [];
    this.recorder.start();
    this.planner.fixedKey = practiceKey === "random" ? undefined : practiceKey;
    this.planner.blockLength = this.blockLength;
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

  /** Plays the cadence again; a drone starts again, which also brings it back if it was cut. */
  replayContext(): void {
    this.countReplay();
    if (this.context === "drone") this.startDrone(this.item.key);
    this.playAndDelayAdvance(contextEvents(this.item.key, this.context, this.model.settings.noteDuration));
    this.notify();
  }

  setShown(isShown: boolean): void {
    if (!isShown) {
      this.model.player.stop();
      this.stopDrone();
    } else if (this.hasStarted && !this.isFinished && this.promptedContext === "drone" && this.droneKey === undefined) {
      this.startDrone(this.item.key);
    }
  }

  replayNote(): void {
    this.countReplay();
    const events = this.exercise.replayEvents(this.item, this.model.settings.noteDuration);
    this.playAndDelayAdvance(events);
    this.lightSlots(withoutDrone(events));
    this.notify();
  }

  /** Plays the note at `position` of the melody, a given one, or any once answered. */
  playSlot(position: number): void {
    const note = heardNotes(this.item)[position];
    const isBlank = blankPositions(this.item).includes(position);
    if (note === undefined || (isBlank && !this.isAnswered)) return;
    this.playPitch(notePitch(this.item.key, note));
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
   * keys just sound their note. While a new key is introduced the question hasn't been heard, so keys do nothing:
   * they can't answer it, and sounding them would cut the introduction and the question after it.
   */
  answer(pitch: Pitch): void {
    if (this.isIntroducingKey) return;
    if (this.isAnswered) {
      this.playPitch(pitch);
      return;
    }
    if (this.isFillIn) {
      this.playMelodyNote(pitch);
      return;
    }
    this.answeredPitches.push(pitch);
    if (this.answeredPitches.length < this.item.expected.length) {
      this.playPitch(pitch);
      return;
    }
    this.gradeAnswer(pitch);
  }

  /**
   * In a melody with notes filled in, the learner plays every note. A given note moves on only for its own degree, in
   * any octave; a blank takes any key as its answer. The melody's last note grades the item.
   */
  private playMelodyNote(pitch: Pitch): void {
    const notes = heardNotes(this.item);
    const position = this.melodyPosition;
    const isBlank = blankPositions(this.item).includes(position);
    if (!isBlank && degreeOf(this.item.key, pitch) !== notes[position].degree) {
      this.playPitch(pitch);
      return;
    }
    if (isBlank) this.answeredPitches.push(pitch);
    if (position === notes.length - 1) {
      this.gradeAnswer(pitch);
      return;
    }
    this.melodyPosition += 1;
    this.playPitch(pitch);
  }

  private get isFillIn(): boolean {
    return this.item.blanks !== undefined;
  }

  /** Lights each slot as its note sounds: `melody`'s events are the melody's notes, in order, from its start. */
  private lightSlots(melody: readonly NoteEvent[]): void {
    this.cancelSlotLighting();
    const count = heardNotes(this.item).length;
    if (count < 2) return;
    const notes = [...melody].sort((a, b) => a.start - b.start).slice(-count);
    if (notes.length < count) return;
    const end = Math.max(...notes.map(noteEventEnd));
    const step = (index: number, elapsed: number) => {
      const start = index < count ? notes[index].start : end;
      this.slotLightingHandle = this.timers.set(() => {
        this.slotLightingHandle = undefined;
        this.playingSlot = index < count ? index : undefined;
        this.notify();
        if (index < count) step(index + 1, start);
      }, Math.max(0, start - elapsed));
    };
    step(0, 0);
  }

  private cancelSlotLighting(): void {
    if (this.slotLightingHandle !== undefined) this.timers.clear(this.slotLightingHandle);
    this.slotLightingHandle = undefined;
    this.playingSlot = undefined;
  }

  /** `lastSound` is the key that completed the answer. */
  private gradeAnswer(lastSound: Pitch): void {
    const result = this.exercise.grade(this.item, this.answeredPitches);
    this.result = result;
    this.score.record(result.notes.filter(({ correct }) => correct).length / result.notes.length);
    for (const { expected, answered } of result.notes) this.model.record(expected, answered);
    this.recordAttempt(result);

    // A right answer has been heard twice already, the question and the answer, so it isn't played again; the
    // resolution to do, if the exercise has one, goes on from its last note.
    const rightLastPitch = result.correct ? lastSound : undefined;
    const feedback = this.exercise.feedbackEvents(this.item, this.model.settings.noteDuration, rightLastPitch);
    const events = this.afterLastNote(feedback, result.correct, lastSound);
    this.cancelLighting();
    this.litPitches = new Set();
    this.playAndDelayAdvance(events);
    this.notify();
    this.light(events, 0, 0);
    // After a wrong answer the right melody plays first, so the slots light with it.
    if (!result.correct) this.lightSlots(events.slice(1, 1 + heardNotes(this.item).length));
  }

  /**
   * The key that completes the answer sounds its own note, right or wrong, like every other key. After a wrong answer
   * the feedback, which starts with the right note, follows a pause later; after a right one, the resolution to do
   * goes on from the key in tempo, a note's length later, as one walk.
   */
  private afterLastNote(feedback: readonly NoteEvent[], correct: boolean, last: Pitch): NoteEvent[] {
    const { noteDuration } = this.model.settings;
    if (correct && feedback.length > 0) {
      return [noteEvent([last], 0, noteDuration), ...feedback.map((event) => shiftedEvent(event, noteDuration))];
    }
    const duration = 1.5 * noteDuration;
    return [noteEvent([last], 0, duration), ...feedback.map((event) => shiftedEvent(event, duration + lastNotePause))];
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
   * to the next question so it begins a pause after the last sound. The drone, which sounds on its
   * own, is left out of them.
   */
  private playAndDelayAdvance(allEvents: readonly NoteEvent[]): void {
    // A new sound cuts the one before, so the slots stop following it, and a key's introduction is over.
    this.cancelSlotLighting();
    this.endIntroduction();
    const events = withoutDrone(allEvents);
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
    const { passedLessons, masteredExercises } = this.model.recordSession(record);
    this.passedLessons.push(...passedLessons);
    this.masteredExercises.push(...masteredExercises);
  }

  /** The exercise's notes on the path; in free practice the learner's set, which may change mid-session. */
  private get noteSet(): NoteSet {
    return this.lessonExercise?.params.tones ?? this.model.noteSet;
  }

  /** The exercise's context on the path, whatever the learner's setting; in free practice the block's. */
  private get context(): KeyContext {
    return this.lessonExercise?.params.context ?? this.freeContext;
  }

  /**
   * The setting's context, or with "random" one of cadence and drone drawn at the start of each block, so the context
   * changes with the key rather than every question. Call it before the item is generated.
   */
  private chooseFreeContext(): KeyContext {
    const setting = this.model.settings.context;
    if (setting !== "random") return setting;
    return this.planner.startsBlock ? randomElement(keyContexts, this.random) : this.freeContext;
  }

  private countReplay(): void {
    if (!this.isAnswered) this.recorder.replayed();
  }

  private recordAttempt(result: ItemResult): void {
    const { identity, type, difficulty } = this.exercise;
    const previousPart = this.recorder.answered(this.item, result, { identity, type, difficulty }, this.sessionSettings(), this.sessionExercise);
    if (previousPart) this.saveRecord(previousPart);
  }

  /**
   * A lesson session keeps its first core exercise's identity whichever exercise a block asks, so it isn't split; a
   * free practice session with a random context names the context "random", for the same reason.
   */
  private get sessionExercise(): string {
    if (this.lesson === undefined) {
      const isRandom = this.model.settings.context === "random";
      return isRandom ? identityWithContext(this.exercise.identity, "random") : this.exercise.identity;
    }
    return exerciseIdentityOf(coreExercises(this.lesson)[0] ?? this.lesson.exercises[0]);
  }

  /**
   * The path asks the block's lesson exercise; free practice asks melodies of the learner's length, with the learner's
   * notes and context. With a second exercise type, free practice would ask the type the learner chose.
   */
  private makeExercise(): ActiveExercise {
    if (this.lessonExercise !== undefined) return lessonActiveExercise(this.lessonExercise);
    const { notesPerQuestion: length, missingNotes } = this.model.settings;
    const params = { tones: this.tones, context: this.context, cadenceFrequency: this.cadenceFrequency, range: this.targetRange, length };
    const isFillIn = missingNotes !== null && missingNotes < length;
    return activeExercise(dictation, isFillIn ? { ...params, missing: missingNotes } : params);
  }

  private nextItem(): void {
    const lesson = this.lesson;
    this.choice = lesson === undefined ? undefined : this.planner.exerciseFor(() => this.exerciseChoices(lesson));
    this.tones = this.noteSet;
    this.planner.repeatedNotes = this.model.settings.repeatedNotes;
    if (lesson === undefined) this.freeContext = this.chooseFreeContext();
    this.exercise = this.makeExercise();
    this.item = this.exercise.next(this.planner, this.degreeWeights());
  }

  /** The saved history with the session so far, so the planner reacts to answers within a session. */
  private historyWithSession(): SessionHistory {
    const current = this.recorder.inProgress();
    const { sessionHistory } = this.model;
    return current === undefined ? sessionHistory : new SessionHistory([...sessionHistory.records, current]);
  }

  private get blockLength(): number {
    if (this.lesson === undefined) return defaultPlannerSettings.blockLength;
    return this.lesson.blockLength ?? this.model.course.planner.blockLength;
  }

  private exerciseChoices(lesson: Lesson): ExerciseChoice[] {
    const { courseProgress, course } = this.model;
    return exerciseChoices(lesson, courseProgress, this.historyWithSession(), new Date(this.clock()), course.planner);
  }

  /**
   * The path weights the lesson's new tones and the exercise's weak degrees; free practice weights weak degrees only
   * with Weight weak notes on. Computed once per item.
   */
  private degreeWeights(): ReadonlyMap<ScaleDegree, number> {
    const weighting = this.degreeWeighting();
    if (weighting === undefined) return new Map();
    return degreeWeights(this.exercise.degrees, this.exercise.identity, this.historyWithSession(), weighting);
  }

  private degreeWeighting(): DegreeWeighting | undefined {
    const lesson = this.lesson;
    if (lesson !== undefined) {
      return {
        newTones: newDegrees(lesson),
        lessonExercises: lesson.exercises.map(exerciseIdentityOf),
        weakDegrees: true,
        settings: this.model.course.planner,
      };
    }
    if (!this.model.settings.weightWeakNotes) return undefined;
    return { newTones: [], lessonExercises: [], weakDegrees: true, settings: defaultPlannerSettings };
  }

  private get cadenceFrequency(): CadenceFrequency {
    return this.lessonExercise?.params.cadenceFrequency ?? "every";
  }

  private get targetRange(): KeyboardRange {
    return this.lessonExercise?.params.range ?? freePracticeTargetRange;
  }

  /** The settings of the current question: its note set, and the key, length and lesson the session started with. */
  private sessionSettings(): SessionSettings {
    const { keyboardRange, playKeyArpeggio } = this.model.settings;
    const noteSet = this.tones;
    const { fixedKey } = this.planner;
    return {
      noteSet: { id: noteSet.id, title: noteSet.title, notes: [...noteSet.notes] },
      context: this.lesson === undefined && this.model.settings.context === "random" ? "random" : this.context,
      cadenceFrequency: this.cadenceFrequency,
      keyboardRange: practiceKeyboardRange(keyboardRange, noteSet),
      ...(fixedKey === undefined ? {} : { practiceKey: fixedKey }),
      ...(this.questionCount === null ? {} : { questionCount: this.questionCount }),
      playKeyArpeggio,
      ...(this.lesson === undefined ? {} : { lesson: this.lesson.id, course: this.courseID }),
    };
  }

  private stopPlayback(): void {
    this.model.player.stop();
    this.stopDrone();
    this.clearQuestionState();
  }

  private startDrone(key: Key): void {
    this.model.player.startDrone(dronePitches(key), droneLevel);
    this.droneKey = key;
  }

  private stopDrone(): void {
    if (this.droneKey === undefined) return;
    this.model.player.stopDrone();
    this.droneKey = undefined;
  }

  private clearQuestionState(): void {
    this.cancelAdvance();
    this.cancelLighting();
    this.cancelSlotLighting();
    this.endIntroduction();
    this.melodyPosition = 0;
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
    this.promptedContext = context;
    const withArpeggio = playKeyArpeggio && isNewKey;
    // A drone carries on from the previous question when the key is the same, so it isn't cut between questions.
    if (context !== "drone") this.stopDrone();
    else if (this.droneKey !== key) this.startDrone(key);
    const prompt = withoutDrone(this.exercise.promptEvents(this.item, { noteDuration, withArpeggio }));
    this.model.player.play(prompt);
    const end = Math.max(0, ...prompt.map(noteEventEnd));
    this.recorder.promptPlayed(end);
    if (withArpeggio) {
      const arpeggio = arpeggioPromptEvents(key, context, noteDuration);
      this.introduceKey(Math.max(...arpeggio.map(noteEventEnd)));
      this.lightArpeggio(arpeggio);
    }
    this.lightSlots(prompt);
  }

  /** Keeps the question back for `seconds`, until the arpeggio ends, so the arpeggio isn't taken for its melody. */
  private introduceKey(seconds: number): void {
    this.isIntroducingKey = true;
    this.introductionHandle = this.timers.set(() => {
      this.endIntroduction();
      this.notify();
    }, seconds);
  }

  private endIntroduction(): void {
    if (this.introductionHandle !== undefined) this.timers.clear(this.introductionHandle);
    this.introductionHandle = undefined;
    this.isIntroducingKey = false;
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

/** The events without the drone's, which the player sounds on its own. */
function withoutDrone(events: readonly NoteEvent[]): NoteEvent[] {
  return events.filter(({ isSustained }) => !isSustained);
}
