import {
  ScaleDegree,
  identify,
  SessionHistory,
  SessionScore,
  Statistics,
  defaultNoteSet,
  defaultPracticeSettings,
  fixedUtcOffset,
  resolveNoteSet,
  unlockProgress,
} from "../../src/core";
import type { ExerciseTypeID, Item, Level, LevelPath, NoteEvent, NoteResult, NoteSet, PathProgress, Pitch, PracticeSettings, SessionRecord, UnlockProgress } from "../../src/core";
import { changeEvent } from "../../src/app/contracts";
import type { AppModelApi, PracticeSessionApi } from "../../src/app/contracts";
import { PracticePath } from "../../src/app/practicePath";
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
  practicePath = new PracticePath(new FakeStorage());
  player = {
    unlock: async () => { this.unlockCalls += 1; },
    play: (events: readonly NoteEvent[]) => { this.played.push(events); },
    stop: () => { this.stopCalls += 1; },
  };

  get noteSet(): NoteSet {
    return resolveNoteSet(this.settings.noteSetID, this.customNoteSets);
  }

  get practiceMode(): PracticeMode { return this.practicePath.mode; }
  get levelPath(): LevelPath { return this.practicePath.path; }
  get pathProgress(): PathProgress { return this.practicePath.progress; }
  get suggestedLevel(): Level | undefined { return this.practicePath.suggestedLevel; }
  get selectedLevel(): Level { return this.practicePath.selectedLevel; }

  setPracticeMode(mode: PracticeMode): void {
    this.practicePath.setMode(mode);
    this.dispatchEvent(new Event(changeEvent));
  }

  selectLevel(id: string): void {
    this.practicePath.selectLevel(id);
    this.dispatchEvent(new Event(changeEvent));
  }

  unlockProgress(level: Level): UnlockProgress {
    return unlockProgress(level, this.sessionHistory, utcOffset);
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

  recordSession(record: SessionRecord): Level[] {
    this.sessionHistory.add(record);
    const passed = this.practicePath.recordSession(record, this.sessionHistory, utcOffset);
    this.dispatchEvent(new Event(changeEvent));
    return passed;
  }

  resetStatistics(): void {
    this.resetCalls += 1;
    this.statistics.reset();
    this.dispatchEvent(new Event(changeEvent));
  }
}

export class FakeSession extends EventTarget implements PracticeSessionApi {
  item: Item = { id: "question", key: 0, given: [], expected: [{ degree: ScaleDegree.three, octave: 0 }] };
  exerciseType: ExerciseTypeID = "identify";
  instruction = "Name the note";
  score = new SessionScore();
  answeredPitch: Pitch | undefined;
  answerSlots: (ScaleDegree | undefined)[] = [];
  noteResults: NoteResult[] = [];
  deleteLastCalls = 0;
  litPitches: ReadonlySet<Pitch> = new Set();
  hasStarted = false;
  isFinished = false;
  questionCount: number | null = 20;
  questionNumber = 1;
  sessionRecord: SessionRecord | undefined;
  level: Level | undefined;
  passedLevels: Level[] = [];
  startCalls = 0;
  nextCalls = 0;
  endCalls = 0;
  resetCalls = 0;
  replayNoteCalls = 0;
  replayContextCalls = 0;
  replayArpeggioCalls = 0;
  answers: Pitch[] = [];

  get isAnswered(): boolean { return this.answeredPitch !== undefined || this.noteResults.length > 0; }
  get answeredCorrectly(): boolean {
    if (this.noteResults.length > 0) return this.noteResults.every(({ correct }) => correct);
    return this.answeredPitch !== undefined && identify.grade(this.item, [this.answeredPitch]).correct;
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
  replayNote(): void { this.replayNoteCalls += 1; }
  replayArpeggio(): void { this.replayArpeggioCalls += 1; }
  deleteLast(): void { this.deleteLastCalls += 1; }

  answer(pitch: Pitch): void {
    this.answers.push(pitch);
    if (this.isAnswered) return;
    this.answeredPitch = pitch;
    this.score.record(identify.grade(this.item, [pitch]).correct);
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
