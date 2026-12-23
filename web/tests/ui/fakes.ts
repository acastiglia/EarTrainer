import {
  blankPositions,
  heardNotes,
  ScaleDegree,
  dictation,
  SessionHistory,
  SessionScore,
  Statistics,
  defaultNoteSet,
  defaultPracticeSettings,
  fixedUtcOffset,
  masteryProgress,
  resolveNoteSet,
} from "../../src/core";
import type {
  Course,
  Curriculum,
  CurriculumProgress,
  Exercise,
  ExerciseTypeID,
  IntroductionID,
  Item,
  MasteryProgress,
  NoteEvent,
  NoteResult,
  NoteSet,
  Pitch,
  PracticeSettings,
  SessionRecord,
} from "../../src/core";
import { changeEvent } from "../../src/app/contracts";
import type { AppModelApi, MelodySlot, PracticeSessionApi } from "../../src/app/contracts";
import { PracticePath } from "../../src/app/practicePath";
import type { SessionOutcome } from "../../src/app/practicePath";
import type { PracticeMode } from "../../src/app/storage";
import { FakeStorage } from "../app/fakes";

const utcOffset = fixedUtcOffset(0);

export class FakeModel extends EventTarget implements AppModelApi {
  settings: PracticeSettings = { ...defaultPracticeSettings };
  statistics = new Statistics();
  sessionHistory = new SessionHistory();
  unlockCalls = 0;
  resetCalls = 0;
  updates: Partial<PracticeSettings>[] = [];
  customNoteSets: NoteSet[] = [];
  played: (readonly NoteEvent[])[] = [];
  stopCalls = 0;
  restartCalls = 0;
  introducedTypes: IntroductionID[] = ["dictation", "fillIn"];
  practicePath: PracticePath;
  player = {
    unlock: async () => { this.unlockCalls += 1; },
    play: (events: readonly NoteEvent[]) => { this.played.push(events); },
    stop: () => { this.stopCalls += 1; },
    startDrone: () => {},
    stopDrone: () => {},
    restart: async () => { this.restartCalls += 1; },
    status: "running · 48 kHz · 2 made",
  };

  /** On `curriculumID`, Scale degrees by default, as for a new learner. */
  constructor(curriculumID?: string) {
    super();
    const storage = new FakeStorage();
    if (curriculumID !== undefined) storage.setItem("earTrainer.curriculum", JSON.stringify(curriculumID));
    this.practicePath = new PracticePath(storage, this.sessionHistory, utcOffset);
  }

  get noteSet(): NoteSet {
    return resolveNoteSet(this.settings.noteSetID, this.customNoteSets);
  }

  get practiceMode(): PracticeMode { return this.practicePath.mode; }
  get curricula(): readonly Curriculum[] { return this.practicePath.curricula; }
  get curriculum(): Curriculum { return this.practicePath.curriculum; }
  get curriculumProgress(): CurriculumProgress { return this.practicePath.progress; }
  get suggestedCourse(): Course | undefined { return this.practicePath.suggestedCourse; }
  get selectedCourse(): Course { return this.practicePath.selectedCourse; }

  setPracticeMode(mode: PracticeMode): void {
    this.practicePath.setMode(mode);
    this.dispatchEvent(new Event(changeEvent));
  }

  selectCurriculum(id: string): void {
    this.practicePath.selectCurriculum(id, this.sessionHistory, utcOffset);
    this.dispatchEvent(new Event(changeEvent));
  }

  selectCourse(id: string): void {
    this.practicePath.selectCourse(id);
    this.dispatchEvent(new Event(changeEvent));
  }

  isExerciseTypeIntroduced(type: IntroductionID): boolean {
    return this.introducedTypes.includes(type);
  }

  markExerciseTypeIntroduced(type: IntroductionID): void {
    this.introducedTypes = [...this.introducedTypes, type];
    this.dispatchEvent(new Event(changeEvent));
  }

  masteryProgress(exercise: Exercise): MasteryProgress {
    return masteryProgress(exercise, this.sessionHistory, utcOffset);
  }

  saveNoteSet(noteSet: NoteSet): void {
    const isNew = !this.customNoteSets.some(({ id }) => id === noteSet.id);
    this.customNoteSets = isNew
      ? [...this.customNoteSets, noteSet]
      : this.customNoteSets.map((existing) => (existing.id === noteSet.id ? noteSet : existing));
    this.updateSettings({ noteSetID: noteSet.id });
  }

  deleteNoteSet(id: string): void {
    this.customNoteSets = this.customNoteSets.filter((noteSet) => noteSet.id !== id);
    this.updateSettings(this.settings.noteSetID === id ? { noteSetID: defaultNoteSet.id } : {});
  }

  updateSettings(changes: Partial<PracticeSettings>): void {
    this.updates.push(changes);
    this.settings = { ...this.settings, ...changes };
    this.dispatchEvent(new Event(changeEvent));
  }

  record(expected: ScaleDegree, answered: ScaleDegree): void {
    this.statistics.record(expected, answered);
    this.dispatchEvent(new Event(changeEvent));
  }

  recordSession(record: SessionRecord): SessionOutcome {
    this.sessionHistory.add(record);
    const outcome = this.practicePath.recordSession(record, this.sessionHistory, utcOffset);
    this.dispatchEvent(new Event(changeEvent));
    return outcome;
  }

  resetStatistics(): void {
    this.resetCalls += 1;
    this.statistics.reset();
    this.dispatchEvent(new Event(changeEvent));
  }
}

export class FakeSession extends EventTarget implements PracticeSessionApi {
  item: Item = { id: "question", key: 0, given: [], expected: [{ degree: ScaleDegree.three, octave: 0 }] };
  exerciseType: ExerciseTypeID = "dictation";
  instruction = "Play the note";
  score = new SessionScore();
  answeredPitch: Pitch | undefined;
  answerSlots: (ScaleDegree | undefined)[] = [];
  noteResults: NoteResult[] = [];
  playingSlot: number | undefined;
  waitingSlot: number | undefined;
  playSlotCalls: number[] = [];
  litPitches: ReadonlySet<Pitch> = new Set();
  hasStarted = false;
  isFinished = false;
  questionCount: number | null = 20;
  questionNumber = 1;
  sessionRecord: SessionRecord | undefined;
  course: Course | undefined;
  courseExercise: Exercise | undefined;
  isStretch = false;
  passedCourses: Course[] = [];
  masteredExercises: Exercise[] = [];
  startCalls = 0;
  nextCalls = 0;
  endCalls = 0;
  resetCalls = 0;
  replayNoteCalls = 0;
  replayContextCalls = 0;
  replayArpeggioCalls = 0;
  answers: Pitch[] = [];

  get melodySlots(): MelodySlot[] {
    const blanks = blankPositions(this.item);
    return heardNotes(this.item).map((note, position) => (blanks.includes(position) ? { blank: blanks.indexOf(position) } : { given: note }));
  }

  get isAnswered(): boolean { return this.answeredPitch !== undefined || this.noteResults.length > 0; }
  get answeredCorrectly(): boolean {
    if (this.noteResults.length > 0) return this.noteResults.every(({ correct }) => correct);
    return this.answeredPitch !== undefined && dictation.grade(this.item, [this.answeredPitch]).correct;
  }

  async start(): Promise<void> {
    this.startCalls += 1;
    this.hasStarted = true;
    this.changed();
  }

  next(): void {
    this.nextCalls += 1;
    this.answeredPitch = undefined;
    this.changed();
  }

  end(): void {
    this.endCalls += 1;
    this.isFinished = true;
    this.changed();
  }

  reset(): void {
    this.resetCalls += 1;
    this.hasStarted = false;
    this.isFinished = false;
    this.changed();
  }

  replayContext(): void { this.replayContextCalls += 1; }
  shown: boolean[] = [];
  setShown(isShown: boolean): void { this.shown.push(isShown); }
  replayNote(): void { this.replayNoteCalls += 1; }
  replayArpeggio(): void { this.replayArpeggioCalls += 1; }
  playSlot(position: number): void { this.playSlotCalls.push(position); }

  answer(pitch: Pitch): void {
    this.answers.push(pitch);
    if (this.isAnswered) return;
    this.answeredPitch = pitch;
    this.score.record(dictation.grade(this.item, [pitch]).correct);
    this.changed();
  }

  changed(): void {
    this.dispatchEvent(new Event(changeEvent));
  }
}

export function mount<T extends HTMLElement>(element: T): T {
  document.body.append(element);
  return element;
}

export function press(key: string, init: KeyboardEventInit = {}, target: EventTarget = window): void {
  target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
}
