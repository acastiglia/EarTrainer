import { SessionHistory, Statistics, defaultNoteSet, localUtcOffset, masteryProgress, resolveNoteSet } from "../core";
import type {
  Course,
  Curriculum,
  CurriculumProgress,
  Exercise,
  Attempt,
  IntroductionID,
  MasteryProgress,
  NoteSet,
  PracticeSettings,
  ScaleDegree,
  SessionRecord,
  UtcOffset,
} from "../core";
import { changeEvent } from "./contracts";
import type { AppModelApi, Player } from "./contracts";
import { loadCustomNoteSets, saveCustomNoteSets } from "./customNoteSets";
import { PracticePath } from "./practicePath";
import type { SessionOutcome } from "./practicePath";
import type { PracticeMode } from "./storage";
import {
  loadIntroducedExerciseTypes,
  loadSessionHistory,
  loadSettings,
  loadStatistics,
  saveIntroducedExerciseTypes,
  saveSessionHistory,
  saveSettings,
  saveStatistics,
} from "./storage";

export class AppModel extends EventTarget implements AppModelApi {
  settings: Readonly<PracticeSettings>;
  statistics: Statistics;
  sessionHistory: SessionHistory;
  customNoteSets: readonly NoteSet[];
  private readonly practicePath: PracticePath;
  private introducedTypes: IntroductionID[];

  constructor(
    private readonly storage: Storage,
    readonly player: Player,
    private readonly utcOffset: UtcOffset = localUtcOffset,
  ) {
    super();
    this.settings = loadSettings(storage);
    this.statistics = loadStatistics(storage);
    this.sessionHistory = loadSessionHistory(storage);
    this.customNoteSets = loadCustomNoteSets(storage);
    this.practicePath = new PracticePath(storage, this.sessionHistory, utcOffset);
    this.introducedTypes = loadIntroducedExerciseTypes(storage);
  }

  get noteSet(): NoteSet {
    return resolveNoteSet(this.settings.noteSetID, this.customNoteSets);
  }

  get practiceMode(): PracticeMode {
    return this.practicePath.mode;
  }

  get curricula(): readonly Curriculum[] {
    return this.practicePath.curricula;
  }

  get curriculum(): Curriculum {
    return this.practicePath.curriculum;
  }

  get curriculumProgress(): CurriculumProgress {
    return this.practicePath.progress;
  }

  get suggestedCourse(): Course | undefined {
    return this.practicePath.suggestedCourse;
  }

  get selectedCourse(): Course {
    return this.practicePath.selectedCourse;
  }

  setPracticeMode(mode: PracticeMode): void {
    this.practicePath.setMode(mode);
    this.dispatchEvent(new Event(changeEvent));
  }

  selectCurriculum(id: string): void {
    this.practicePath.selectCurriculum(id, this.sessionHistory, this.utcOffset);
    this.dispatchEvent(new Event(changeEvent));
  }

  isExerciseTypeIntroduced(type: IntroductionID): boolean {
    const isMet = (attempt: Attempt) => (type === "fillIn" ? attempt.exercise.split("|").some((part) => part.startsWith("fill")) : attempt.type === type);
    return this.introducedTypes.includes(type) || this.sessionHistory.records.some(({ attempts }) => attempts.some(isMet));
  }

  markExerciseTypeIntroduced(type: IntroductionID): void {
    if (this.introducedTypes.includes(type)) return;
    this.introducedTypes = [...this.introducedTypes, type];
    saveIntroducedExerciseTypes(this.storage, this.introducedTypes);
    this.dispatchEvent(new Event(changeEvent));
  }

  selectCourse(id: string): void {
    this.practicePath.selectCourse(id);
    this.dispatchEvent(new Event(changeEvent));
  }

  masteryProgress(exercise: Exercise): MasteryProgress {
    return masteryProgress(exercise, this.sessionHistory, this.utcOffset);
  }

  updateSettings(changes: Partial<PracticeSettings>): void {
    this.settings = { ...this.settings, ...changes };
    saveSettings(this.storage, this.settings);
    this.dispatchEvent(new Event(changeEvent));
  }

  saveNoteSet(noteSet: NoteSet): void {
    const isNew = !this.customNoteSets.some(({ id }) => id === noteSet.id);
    this.customNoteSets = isNew
      ? [...this.customNoteSets, noteSet]
      : this.customNoteSets.map((existing) => (existing.id === noteSet.id ? noteSet : existing));
    saveCustomNoteSets(this.storage, this.customNoteSets);
    this.updateSettings({ noteSetID: noteSet.id });
  }

  deleteNoteSet(id: string): void {
    this.customNoteSets = this.customNoteSets.filter((noteSet) => noteSet.id !== id);
    saveCustomNoteSets(this.storage, this.customNoteSets);
    const wasSelected = this.settings.noteSetID === id;
    this.updateSettings(wasSelected ? { noteSetID: defaultNoteSet.id } : {});
  }

  record(expected: ScaleDegree, answered: ScaleDegree): void {
    this.statistics.record(expected, answered);
    this.saveStatisticsAndNotify();
  }

  recordSession(record: SessionRecord): SessionOutcome {
    this.sessionHistory.add(record);
    saveSessionHistory(this.storage, this.sessionHistory);
    const outcome = this.practicePath.recordSession(record, this.sessionHistory, this.utcOffset);
    this.dispatchEvent(new Event(changeEvent));
    return outcome;
  }

  resetStatistics(): void {
    this.statistics.reset();
    this.sessionHistory = new SessionHistory();
    saveSessionHistory(this.storage, this.sessionHistory);
    this.practicePath.reset();
    this.saveStatisticsAndNotify();
  }

  private saveStatisticsAndNotify(): void {
    saveStatistics(this.storage, this.statistics);
    this.dispatchEvent(new Event(changeEvent));
  }
}
