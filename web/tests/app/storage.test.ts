import { describe, expect, it } from "vitest";
import { ScaleDegree as D, SessionHistory, Statistics, defaultPracticeSettings } from "../../src/core";
import { loadSessionHistory, loadSettings, loadStatistics, saveSessionHistory, saveSettings, saveStatistics } from "../../src/app/storage";
import { FakeStorage, sampleSessionRecord } from "./fakes";

describe("storage", () => {
  it("round-trips settings under earTrainer.settings", () => {
    const storage = new FakeStorage();
    const settings = { ...defaultPracticeSettings, noteSetID: "chromatic", noteDuration: 0.9 };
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
    const { instrument: _, ...older } = { ...defaultPracticeSettings, noteSetID: "chromatic" };
    storage.setItem("earTrainer.settings", JSON.stringify(older));
    expect(loadSettings(storage)).toEqual({ ...defaultPracticeSettings, noteSetID: "chromatic" });
  });

  it("loads settings saved with a preset as the same note set, and saves them under noteSetID", () => {
    const storage = new FakeStorage();
    const { noteSetID: _, ...rest } = defaultPracticeSettings;
    storage.setItem("earTrainer.settings", JSON.stringify({ ...rest, preset: "solLaTiDo" }));
    const settings = loadSettings(storage);
    expect(settings).toEqual({ ...defaultPracticeSettings, noteSetID: "solLaTiDo" });
    saveSettings(storage, settings);
    const saved = JSON.parse(storage.getItem("earTrainer.settings")!);
    expect(saved.noteSetID).toBe("solLaTiDo");
    expect(saved).not.toHaveProperty("preset");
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

  describe("session history", () => {
    it("round-trips under earTrainer.sessions", () => {
      const storage = new FakeStorage();
      const history = new SessionHistory([sampleSessionRecord("a"), sampleSessionRecord("b")]);
      saveSessionHistory(storage, history);
      expect(storage.items.has("earTrainer.sessions")).toBe(true);
      expect(loadSessionHistory(storage).records).toEqual(history.records);
    });

    it("is empty when nothing is stored", () => {
      expect(loadSessionHistory(new FakeStorage()).records).toEqual([]);
    });

    it.each([["malformed JSON", "{not json"], ["an object", "{}"], ["null", "null"]])("is empty for %s", (_, text) => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.sessions", text);
      expect(loadSessionHistory(storage).records).toEqual([]);
    });

    it("skips invalid records and keeps the rest", () => {
      const storage = new FakeStorage();
      const valid = sampleSessionRecord("valid");
      storage.setItem("earTrainer.sessions", JSON.stringify([{ ...valid, id: 3 }, null, valid, "session"]));
      expect(loadSessionHistory(storage).records).toEqual([valid]);
    });

    it("ignores failed writes", () => {
      const storage = new FakeStorage();
      storage.failWrites = true;
      expect(() => saveSessionHistory(storage, new SessionHistory([sampleSessionRecord("a")]))).not.toThrow();
    });
  });
});
