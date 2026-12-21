import { describe, expect, it } from "vitest";
import {
  ScaleDegree as D,
  SessionHistory,
  Statistics,
  classicLevels,
  coreExercises,
  defaultPracticeSettings,
  exerciseIdentityOf,
} from "../../src/core";
import {
  clearCurriculumProgress,
  loadCurriculumID,
  loadCurriculumProgress,
  loadPathProgress,
  loadPracticeMode,
  loadSelectedCourseID,
  loadSelectedLevelID,
  loadSessionHistory,
  loadSettings,
  loadStatistics,
  loadIntroducedExerciseTypes,
  migrateToCurricula,
  resolveCurriculumID,
  saveIntroducedExerciseTypes,
  seedCurriculumProgress,
  saveCurriculumID,
  saveCurriculumProgress,
  savePracticeMode,
  saveSelectedCourseID,
  saveSessionHistory,
  saveSettings,
  saveStatistics,
} from "../../src/app/storage";
import { FakeStorage, courseSessionRecord, sampleSessionRecord, sampleSessionRecordVersion1 } from "./fakes";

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

  it("saves Weight weak notes and loads settings saved before it with it off", () => {
    const storage = new FakeStorage();
    saveSettings(storage, { ...defaultPracticeSettings, weightWeakNotes: true });
    expect(loadSettings(storage).weightWeakNotes).toBe(true);
    const { weightWeakNotes: _, ...older } = defaultPracticeSettings;
    storage.setItem("earTrainer.settings", JSON.stringify(older));
    expect(loadSettings(storage).weightWeakNotes).toBe(false);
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

    it("reads version 1 records and saves them back as version 2", () => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.sessions", JSON.stringify([sampleSessionRecordVersion1("old")]));
      saveSessionHistory(storage, loadSessionHistory(storage));
      const [saved] = JSON.parse(storage.getItem("earTrainer.sessions")!);
      expect(saved).toEqual(sampleSessionRecord("old"));
      expect(saved.version).toBe(2);
      expect(saved).not.toHaveProperty("answers");
    });

    it("reads a mix of version 1 and version 2 records in order", () => {
      const storage = new FakeStorage();
      const stored = [sampleSessionRecordVersion1("a", 1), sampleSessionRecord("b", 2), sampleSessionRecordVersion1("c", 3)];
      storage.setItem("earTrainer.sessions", JSON.stringify(stored));
      expect(loadSessionHistory(storage).records).toEqual([sampleSessionRecord("a", 1), sampleSessionRecord("b", 2), sampleSessionRecord("c", 3)]);
    });

    it("skips malformed version 2 records", () => {
      const storage = new FakeStorage();
      const valid = sampleSessionRecord("valid");
      const wrongCount = { ...valid, id: "wrong", attempts: [{ ...valid.attempts[0], answered: [] }] };
      const unknownType = { ...valid, id: "unknown", attempts: [{ ...valid.attempts[0], type: "sing" }] };
      storage.setItem("earTrainer.sessions", JSON.stringify([wrongCount, valid, unknownType]));
      expect(loadSessionHistory(storage).records).toEqual([valid]);
    });

    it("ignores failed writes", () => {
      const storage = new FakeStorage();
      storage.failWrites = true;
      expect(() => saveSessionHistory(storage, new SessionHistory([sampleSessionRecord("a")]))).not.toThrow();
    });
  });

  describe("the path", () => {
    it("starts on the path when no mode is saved", () => {
      expect(loadPracticeMode(new FakeStorage())).toBe("path");
    });

    it("round-trips the practice mode under earTrainer.practiceMode", () => {
      const storage = new FakeStorage();
      savePracticeMode(storage, "free");
      expect(storage.getItem("earTrainer.practiceMode")).toBe('"free"');
      expect(loadPracticeMode(storage)).toBe("free");
    });

    it.each([["malformed JSON", "{not"], ["an unknown mode", '"levels"']])("starts on the path for %s", (_, text) => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.practiceMode", text);
      expect(loadPracticeMode(storage)).toBe("path");
    });

    it("reads each path's progress saved before curricula under earTrainer.pathProgress", () => {
      const storage = new FakeStorage();
      const saved = { majorKeys: { passedLevelIDs: ["majorKeys.1", "majorKeys.2"] }, other: { passedLevelIDs: ["other.1"] } };
      storage.setItem("earTrainer.pathProgress", JSON.stringify(saved));
      expect(loadPathProgress(storage, "majorKeys")).toEqual({ passedLevelIDs: ["majorKeys.1", "majorKeys.2"] });
    });

    it.each([
      ["nothing stored", undefined],
      ["malformed JSON", "{not"],
      ["a list", "[]"],
      ["another path only", JSON.stringify({ other: { passedLevelIDs: ["other.1"] } })],
      ["ids that aren't strings", JSON.stringify({ majorKeys: { passedLevelIDs: [1] } })],
    ])("has no path progress for %s", (_, text) => {
      const storage = new FakeStorage();
      if (text !== undefined) storage.setItem("earTrainer.pathProgress", text);
      expect(loadPathProgress(storage, "majorKeys")).toEqual({ passedLevelIDs: [] });
    });

    it.each([["a level id", '"majorKeys.4"', "majorKeys.4"], ["malformed JSON", "{not", undefined], ["a number", "4", undefined]])(
      "reads the level chosen before curricula from %s",
      (_, text, id) => {
        const storage = new FakeStorage();
        storage.setItem("earTrainer.selectedLevel", text);
        expect(loadSelectedLevelID(storage)).toBe(id);
      },
    );

    it("ignores failed writes", () => {
      const storage = new FakeStorage();
      storage.failWrites = true;
      expect(() => savePracticeMode(storage, "free")).not.toThrow();
      expect(() => saveCurriculumProgress(storage, "classic", { passedCourseIDs: [], masteredExercises: {} })).not.toThrow();
      expect(() => saveSelectedCourseID(storage, "majorKeys.1")).not.toThrow();
      expect(() => migrateToCurricula(storage, new SessionHistory(), new Date())).not.toThrow();
    });
  });

  describe("curricula", () => {
    const empty = { passedCourseIDs: [], masteredExercises: {} };
    const progress = {
      passedCourseIDs: ["majorKeys.1"],
      masteredExercises: { "0.0,7.0|cadence|every|oneOctave": "2026-12-19T09:00:00.000Z" },
    };

    it("round-trips each curriculum's progress under earTrainer.curriculumProgress", () => {
      const storage = new FakeStorage();
      saveCurriculumProgress(storage, "classic", progress);
      saveCurriculumProgress(storage, "other", empty);
      expect(JSON.parse(storage.getItem("earTrainer.curriculumProgress")!)).toEqual({ classic: progress, other: empty });
      expect(loadCurriculumProgress(storage, "classic")).toEqual(progress);
    });

    it.each([
      ["nothing stored", undefined],
      ["malformed JSON", "{not"],
      ["a list", "[]"],
      ["another curriculum only", JSON.stringify({ other: progress })],
      ["ids that aren't strings", JSON.stringify({ classic: { ...progress, passedCourseIDs: [1] } })],
      ["no mastered exercises", JSON.stringify({ classic: { passedCourseIDs: [] } })],
      ["a mastery time that isn't a string", JSON.stringify({ classic: { passedCourseIDs: [], masteredExercises: { a: 1 } } })],
    ])("has no curriculum progress for %s", (_, text) => {
      const storage = new FakeStorage();
      if (text !== undefined) storage.setItem("earTrainer.curriculumProgress", text);
      expect(loadCurriculumProgress(storage, "classic")).toEqual(empty);
    });

    it("clears every curriculum's progress", () => {
      const storage = new FakeStorage();
      saveCurriculumProgress(storage, "classic", progress);
      clearCurriculumProgress(storage);
      expect(storage.getItem("earTrainer.curriculumProgress")).toBe("{}");
    });

    it("round-trips the curriculum under earTrainer.curriculum", () => {
      const storage = new FakeStorage();
      expect(loadCurriculumID(storage)).toBeUndefined();
      saveCurriculumID(storage, "classic");
      expect(storage.getItem("earTrainer.curriculum")).toBe('"classic"');
      expect(loadCurriculumID(storage)).toBe("classic");
    });

    it("round-trips and removes the chosen course under earTrainer.selectedCourse", () => {
      const storage = new FakeStorage();
      saveSelectedCourseID(storage, "majorKeys.4");
      expect(loadSelectedCourseID(storage)).toBe("majorKeys.4");
      saveSelectedCourseID(storage, undefined);
      expect(storage.items.has("earTrainer.selectedCourse")).toBe(false);
      expect(loadSelectedCourseID(storage)).toBeUndefined();
    });

    it.each([["malformed JSON", "{not"], ["a number", "4"]])("has no chosen course for %s", (_, text) => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.selectedCourse", text);
      expect(loadSelectedCourseID(storage)).toBeUndefined();
    });
  });

  describe("migrating to curricula", () => {
    const now = new Date("2026-12-20T12:00:00.000Z");
    const [doSol, doMiSol] = classicLevels.courses;
    const identity = (index: number) => exerciseIdentityOf(coreExercises(classicLevels.courses[index])[0]);

    function migrated(pathProgress: unknown, history = new SessionHistory()) {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.pathProgress", JSON.stringify(pathProgress));
      migrateToCurricula(storage, history, now);
      return storage;
    }

    it("passes the Classic levels courses of the Major keys levels passed and masters their exercises", () => {
      const storage = migrated({ majorKeys: { passedLevelIDs: ["majorKeys.2", "majorKeys.1", "majorKeys.99"] } });
      expect(loadCurriculumProgress(storage, "classic")).toEqual({
        passedCourseIDs: ["majorKeys.2", "majorKeys.1"],
        masteredExercises: { [identity(0)]: now.toISOString(), [identity(1)]: now.toISOString() },
      });
    });

    it("dates a mastered exercise by its newest session", () => {
      const history = new SessionHistory([
        courseSessionRecord("a", doSol, "2026-12-18T09:00:00.000Z"),
        courseSessionRecord("b", doSol, "2026-12-19T09:00:00.000Z"),
        courseSessionRecord("c", doMiSol, "2026-12-19T10:00:00.000Z"),
      ]);
      const storage = migrated({ majorKeys: { passedLevelIDs: ["majorKeys.1"] } }, history);
      expect(loadCurriculumProgress(storage, "classic").masteredExercises).toEqual({ [identity(0)]: "2026-12-19T09:00:00.000Z" });
    });

    it("leaves the old keys in place", () => {
      const storage = migrated({ majorKeys: { passedLevelIDs: ["majorKeys.1"] } });
      expect(loadPathProgress(storage, "majorKeys")).toEqual({ passedLevelIDs: ["majorKeys.1"] });
    });

    it("moves the chosen level to the chosen course", () => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.selectedLevel", JSON.stringify("majorKeys.4"));
      migrateToCurricula(storage, new SessionHistory(), now);
      expect(loadSelectedCourseID(storage)).toBe("majorKeys.4");
      expect(loadSelectedLevelID(storage)).toBe("majorKeys.4");
    });

    it("starts with no progress from malformed path progress", () => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.pathProgress", "{not");
      migrateToCurricula(storage, new SessionHistory(), now);
      expect(loadCurriculumProgress(storage, "classic")).toEqual({ passedCourseIDs: [], masteredExercises: {} });
    });

    it("runs only while no curriculum progress is saved", () => {
      const storage = migrated({ majorKeys: { passedLevelIDs: ["majorKeys.1"] } });
      clearCurriculumProgress(storage);
      storage.setItem("earTrainer.selectedLevel", JSON.stringify("majorKeys.4"));
      migrateToCurricula(storage, new SessionHistory(), now);
      expect(loadCurriculumProgress(storage, "classic").passedCourseIDs).toEqual([]);
      expect(loadSelectedCourseID(storage)).toBeUndefined();
    });
  });

  describe("the default curriculum and carrying progress over", () => {
    const classicProgress = { passedCourseIDs: ["majorKeys.1", "majorKeys.2"], masteredExercises: { a: "2026-12-19T09:00:00.000Z" } };

    it("chooses Scale degrees for a new learner and saves it", () => {
      const storage = new FakeStorage();
      expect(resolveCurriculumID(storage, new SessionHistory())).toBe("scaleDegrees");
      expect(loadCurriculumID(storage)).toBe("scaleDegrees");
    });

    it("keeps a saved built-in curriculum, and replaces an unknown one", () => {
      const storage = new FakeStorage();
      saveCurriculumID(storage, "classic");
      expect(resolveCurriculumID(storage, new SessionHistory())).toBe("classic");
      saveCurriculumID(storage, "gone");
      expect(resolveCurriculumID(storage, new SessionHistory())).toBe("scaleDegrees");
    });

    it("chooses Classic levels for a learner with progress on it", () => {
      const storage = new FakeStorage();
      saveCurriculumProgress(storage, "classic", classicProgress);
      expect(resolveCurriculumID(storage, new SessionHistory())).toBe("classic");
      expect(loadCurriculumID(storage)).toBe("classic");
    });

    it("chooses Classic levels for a learner with a path session", () => {
      const record = courseSessionRecord("a", classicLevels.courses[0], "2026-12-19T09:00:00.000Z");
      expect(resolveCurriculumID(new FakeStorage(), new SessionHistory([record]))).toBe("classic");
    });

    it("seeds Scale degrees from Classic levels once, without overwriting its own progress", () => {
      const storage = new FakeStorage();
      saveCurriculumProgress(storage, "classic", classicProgress);
      seedCurriculumProgress(storage, "scaleDegrees");
      const seeded = loadCurriculumProgress(storage, "scaleDegrees");
      expect(seeded.passedCourseIDs).toEqual(["scaleDegrees.1", "scaleDegrees.2"]);
      seedCurriculumProgress(storage, "scaleDegrees");
      expect(loadCurriculumProgress(storage, "scaleDegrees")).toEqual(seeded);
      saveCurriculumProgress(storage, "classic", { ...classicProgress, passedCourseIDs: ["majorKeys.3"] });
      seedCurriculumProgress(storage, "scaleDegrees");
      expect(loadCurriculumProgress(storage, "scaleDegrees")).toEqual(seeded);
    });

    it("seeds nothing for Classic levels", () => {
      const storage = new FakeStorage();
      seedCurriculumProgress(storage, "classic");
      expect(storage.getItem("earTrainer.curriculumProgress")).toBeNull();
    });
  });

  describe("exercise type introductions", () => {
    it("round-trips the dismissed types under earTrainer.introducedExerciseTypes, skipping unknown ones", () => {
      const storage = new FakeStorage();
      expect(loadIntroducedExerciseTypes(storage)).toEqual([]);
      saveIntroducedExerciseTypes(storage, ["dictation"]);
      expect(loadIntroducedExerciseTypes(storage)).toEqual(["dictation"]);
      storage.setItem("earTrainer.introducedExerciseTypes", JSON.stringify(["identify", "sing", 3, "dictation", "dictation"]));
      expect(loadIntroducedExerciseTypes(storage)).toEqual(["dictation"]);
      storage.setItem("earTrainer.introducedExerciseTypes", "{");
      expect(loadIntroducedExerciseTypes(storage)).toEqual([]);
    });
  });
});
