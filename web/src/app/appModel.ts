import { Statistics, defaultNoteSet } from "../core";
import type { NoteSet, PracticeSettings, ScaleDegree } from "../core";
import { changeEvent } from "./contracts";
import type { AppModelApi, Player } from "./contracts";
import { loadCustomNoteSets, resolveNoteSet, saveCustomNoteSets } from "./customNoteSets";
import { loadSettings, loadStatistics, saveSettings, saveStatistics } from "./storage";

export class AppModel extends EventTarget implements AppModelApi {
  settings: Readonly<PracticeSettings>;
  statistics: Statistics;
  customNoteSets: readonly NoteSet[];

  constructor(
    private readonly storage: Storage,
    readonly player: Player,
  ) {
    super();
    this.settings = loadSettings(storage);
    this.statistics = loadStatistics(storage);
    this.customNoteSets = loadCustomNoteSets(storage);
  }

  get noteSet(): NoteSet {
    return resolveNoteSet(this.settings.noteSetID, this.customNoteSets);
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

  resetStatistics(): void {
    this.statistics.reset();
    this.saveStatisticsAndNotify();
  }

  private saveStatisticsAndNotify(): void {
    saveStatistics(this.storage, this.statistics);
    this.dispatchEvent(new Event(changeEvent));
  }
}
