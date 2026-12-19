import { Statistics } from "../core";
import type { PracticeSettings, ScaleDegree } from "../core";
import { changeEvent } from "./contracts";
import type { AppModelApi, Player } from "./contracts";
import { loadSettings, loadStatistics, saveSettings, saveStatistics } from "./storage";

export class AppModel extends EventTarget implements AppModelApi {
  settings: Readonly<PracticeSettings>;
  statistics: Statistics;

  constructor(
    private readonly storage: Storage,
    readonly player: Player,
  ) {
    super();
    this.settings = loadSettings(storage);
    this.statistics = loadStatistics(storage);
  }

  updateSettings(changes: Partial<PracticeSettings>): void {
    this.settings = { ...this.settings, ...changes };
    saveSettings(this.storage, this.settings);
    this.dispatchEvent(new Event(changeEvent));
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
