import { Question, ScaleDegree, SessionHistory, SessionScore, Statistics, defaultNoteSet, defaultPracticeSettings } from "../../src/core";
import type { NoteEvent, NoteSet, Pitch, PracticeSettings, SessionRecord } from "../../src/core";
import { changeEvent } from "../../src/app/contracts";
import { resolveNoteSet } from "../../src/app/customNoteSets";
import type { AppModelApi, PracticeSessionApi } from "../../src/app/contracts";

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
  player = {
    unlock: async () => { this.unlockCalls += 1; },
    play: (events: readonly NoteEvent[]) => { this.played.push(events); },
    stop: () => { this.stopCalls += 1; },
  };

  get noteSet(): NoteSet {
    return resolveNoteSet(this.settings.noteSetID, this.customNoteSets);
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

  recordSession(record: SessionRecord): void {
    this.sessionHistory.add(record);
    this.dispatchEvent(new Event(changeEvent));
  }

  resetStatistics(): void {
    this.resetCalls += 1;
    this.statistics.reset();
    this.dispatchEvent(new Event(changeEvent));
  }
}

export class FakeSession extends EventTarget implements PracticeSessionApi {
  question = new Question(0, ScaleDegree.three, "question");
  score = new SessionScore();
  answeredPitch: Pitch | undefined;
  litPitches: ReadonlySet<Pitch> = new Set();
  hasStarted = false;
  isFinished = false;
  questionCount: number | null = 20;
  questionNumber = 1;
  sessionRecord: SessionRecord | undefined;
  startCalls = 0;
  nextCalls = 0;
  endCalls = 0;
  resetCalls = 0;
  replayNoteCalls = 0;
  replayContextCalls = 0;
  replayArpeggioCalls = 0;
  answers: Pitch[] = [];

  get isAnswered(): boolean { return this.answeredPitch !== undefined; }
  get answeredCorrectly(): boolean {
    return this.answeredPitch !== undefined && this.question.isCorrect(this.answeredPitch);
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

  answer(pitch: Pitch): void {
    this.answers.push(pitch);
    if (this.isAnswered) return;
    this.answeredPitch = pitch;
    this.score.record(this.question.isCorrect(pitch));
    this.changed();
  }

  private changed(): void {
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
