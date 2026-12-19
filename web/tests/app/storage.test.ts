import { describe, expect, it } from "vitest";
import { ScaleDegree as D, Statistics, defaultPracticeSettings } from "../../src/core";
import { loadSettings, loadStatistics, saveSettings, saveStatistics } from "../../src/app/storage";
import { FakeStorage } from "./fakes";

describe("storage", () => {
  it("round-trips settings under earTrainer.settings", () => {
    const storage = new FakeStorage();
    const settings = { ...defaultPracticeSettings, preset: "chromatic" as const, noteDuration: 0.9 };
    saveSettings(storage, settings);
    expect(storage.items.has("earTrainer.settings")).toBe(true);
    expect(loadSettings(storage)).toEqual(settings);
  });

  it("round-trips statistics under earTrainer.statistics", () => {
    const storage = new FakeStorage();
    const statistics = new Statistics();
    statistics.record(D.one, D.three);
    saveStatistics(storage, statistics);
    expect(storage.items.has("earTrainer.statistics")).toBe(true);
    expect(loadStatistics(storage).toJSON()).toEqual(statistics.toJSON());
  });

  it("returns defaults when nothing is stored", () => {
    const storage = new FakeStorage();
    expect(loadSettings(storage)).toEqual(defaultPracticeSettings);
    expect(loadStatistics(storage).isEmpty).toBe(true);
  });

  it("loads settings saved before the sound could be chosen with the piano", () => {
    const storage = new FakeStorage();
    const { instrument: _, ...older } = { ...defaultPracticeSettings, preset: "chromatic" as const };
    storage.setItem("earTrainer.settings", JSON.stringify(older));
    expect(loadSettings(storage)).toEqual({ ...defaultPracticeSettings, preset: "chromatic" });
  });

  it("returns defaults for malformed data", () => {
    const storage = new FakeStorage();
    storage.setItem("earTrainer.settings", "{not json");
    storage.setItem("earTrainer.statistics", JSON.stringify({ records: { "99": {} } }));
    expect(loadSettings(storage)).toEqual(defaultPracticeSettings);
    expect(loadStatistics(storage).isEmpty).toBe(true);
  });

  it("ignores failed writes", () => {
    const storage = new FakeStorage();
    storage.failWrites = true;
    expect(() => saveSettings(storage, defaultPracticeSettings)).not.toThrow();
    expect(() => saveStatistics(storage, new Statistics())).not.toThrow();
  });
});
