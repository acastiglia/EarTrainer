import { describe, expect, it } from "vitest";
import { SessionHistory, classicLevels, fixedUtcOffset, scaleDegrees } from "../../src/core";
import type { Course } from "../../src/core";
import { PracticePath } from "../../src/app/practicePath";
import { FakeStorage, courseSessionRecord, passingSessions } from "./fakes";

const levels = classicLevels.courses;
const utc = fixedUtcOffset(0);

const makePath = (storage: Storage, history = new SessionHistory()) => new PracticePath(storage, history, utc);

/** Records the course's passing sessions, as at the end of the last one. */
function pass(practicePath: PracticePath, level: Course, history = new SessionHistory()): Course[] {
  const sessions = passingSessions(level);
  for (const session of sessions) history.add(session);
  return practicePath.recordSession(sessions.at(-1)!, history, utc).passedCourses;
}

/** Storage with Classic levels chosen. */
function classicStorage(): FakeStorage {
  const storage = new FakeStorage();
  storage.setItem("earTrainer.curriculum", JSON.stringify("classic"));
  return storage;
}

describe("PracticePath", () => {
  it("starts learners who chose Classic levels on the path at its first course", () => {
    const practicePath = makePath(classicStorage());
    expect(practicePath.mode).toBe("path");
    expect(practicePath.curriculum).toBe(classicLevels);
    expect(practicePath.progress.passedCourseIDs).toEqual([]);
    expect(practicePath.suggestedCourse).toBe(levels[0]);
    expect(practicePath.selectedCourse).toBe(levels[0]);
  });

  it("saves the mode", () => {
    const storage = classicStorage();
    makePath(storage).setMode("free");
    expect(makePath(storage).mode).toBe("free");
  });

  it("selects and saves a chosen level", () => {
    const storage = classicStorage();
    makePath(storage).selectCourse(levels[4].id);
    expect(makePath(storage).selectedCourse).toBe(levels[4]);
  });

  it("ignores a level that isn't on the path", () => {
    const practicePath = makePath(classicStorage());
    practicePath.selectCourse(levels[4].id);
    practicePath.selectCourse("majorKeys.99");
    expect(practicePath.selectedCourse).toBe(levels[4]);
  });

  it("follows the suggestion when the saved choice names no course", () => {
    const storage = classicStorage();
    storage.setItem("earTrainer.selectedCourse", JSON.stringify("majorKeys.99"));
    expect(makePath(storage).selectedCourse).toBe(levels[0]);
  });

  it("passes the levels a session newly meets and saves them", () => {
    const storage = classicStorage();
    const practicePath = makePath(storage);
    expect(pass(practicePath, levels[0])).toEqual([levels[0]]);
    expect(practicePath.progress.passedCourseIDs).toEqual([levels[0].id]);
    expect(makePath(storage).progress.passedCourseIDs).toEqual([levels[0].id]);
  });

  it("passes nothing while the rule isn't met", () => {
    const practicePath = makePath(classicStorage());
    const session = courseSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z");
    expect(practicePath.recordSession(session, new SessionHistory([session]), utc)).toEqual({ passedCourses: [], masteredExercises: [] });
    expect(practicePath.progress.passedCourseIDs).toEqual([]);
  });

  it("moves the selection to the next suggestion when the suggested level is passed", () => {
    const practicePath = makePath(classicStorage());
    pass(practicePath, levels[0]);
    expect(practicePath.selectedCourse).toBe(levels[1]);
  });

  it("moves a chosen level that is passed to the suggestion", () => {
    const storage = classicStorage();
    const practicePath = makePath(storage);
    practicePath.selectCourse(levels[3].id);
    pass(practicePath, levels[3]);
    expect(practicePath.selectedCourse).toBe(levels[4]);
    expect(makePath(storage).selectedCourse).toBe(levels[4]);
  });

  it("keeps a chosen level when another level is passed", () => {
    const practicePath = makePath(classicStorage());
    practicePath.selectCourse(levels[3].id);
    pass(practicePath, levels[0]);
    expect(practicePath.selectedCourse).toBe(levels[3]);
  });

  it("keeps a passed level chosen for review", () => {
    const practicePath = makePath(classicStorage());
    const history = new SessionHistory();
    pass(practicePath, levels[0], history);
    pass(practicePath, levels[1], history);
    practicePath.selectCourse(levels[0].id);
    pass(practicePath, levels[2], history);
    expect(practicePath.selectedCourse).toBe(levels[0]);
  });

  it("follows the suggestion again once the suggested level is chosen", () => {
    const practicePath = makePath(classicStorage());
    practicePath.selectCourse(levels[3].id);
    practicePath.selectCourse(levels[0].id);
    pass(practicePath, levels[0]);
    expect(practicePath.selectedCourse).toBe(levels[1]);
  });

  it("selects the last course once every course is passed", () => {
    const storage = classicStorage();
    const progress = { passedCourseIDs: levels.map(({ id }) => id), masteredExercises: {} };
    storage.setItem("earTrainer.curriculumProgress", JSON.stringify({ classic: progress }));
    const practicePath = makePath(storage);
    expect(practicePath.suggestedCourse).toBeUndefined();
    expect(practicePath.selectedCourse).toBe(levels.at(-1));
  });

  it("forgets the progress and the chosen level on reset, keeping the mode", () => {
    const storage = classicStorage();
    const practicePath = makePath(storage);
    practicePath.setMode("free");
    pass(practicePath, levels[0]);
    practicePath.selectCourse(levels[5].id);
    practicePath.reset();
    const reloaded = makePath(storage);
    for (const state of [practicePath, reloaded]) {
      expect(state.progress.passedCourseIDs).toEqual([]);
      expect(state.selectedCourse).toBe(levels[0]);
      expect(state.mode).toBe("free");
    }
  });

  it("uses the default when the saved curriculum is unknown and nothing was practised on the path", () => {
    const storage = new FakeStorage();
    storage.setItem("earTrainer.curriculum", JSON.stringify("unknown"));
    expect(makePath(storage).curriculum).toBe(scaleDegrees);
  });

  describe("choosing a curriculum", () => {
    const degreesCourses = scaleDegrees.courses;
    const savedCurriculum = (storage: FakeStorage) => JSON.parse(storage.getItem("earTrainer.curriculum")!);
    const savedProgress = (storage: FakeStorage) => JSON.parse(storage.getItem("earTrainer.curriculumProgress")!);

    it("starts new learners on Scale degrees at its first course", () => {
      const practicePath = makePath(new FakeStorage());
      expect(practicePath.curriculum).toBe(scaleDegrees);
      expect(practicePath.selectedCourse).toBe(degreesCourses[0]);
    });

    it("lists Scale degrees first, then Classic levels", () => {
      expect(makePath(new FakeStorage()).curricula).toEqual([scaleDegrees, classicLevels]);
    });

    it("keeps a saved choice of Scale degrees whatever Classic levels progress there is", () => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.curriculum", JSON.stringify("scaleDegrees"));
      storage.setItem("earTrainer.curriculumProgress", JSON.stringify({ classic: { passedCourseIDs: ["majorKeys.1"], masteredExercises: {} } }));
      expect(makePath(storage).curriculum).toBe(scaleDegrees);
    });

    it("switches curriculum, saves it and follows the new curriculum's suggestion", () => {
      const storage = classicStorage();
      const practicePath = makePath(storage);
      practicePath.selectCourse(levels[4].id);
      practicePath.selectCurriculum("scaleDegrees", new SessionHistory(), utc);
      expect(practicePath.curriculum).toBe(scaleDegrees);
      expect(practicePath.selectedCourse).toBe(degreesCourses[0]);
      expect(savedCurriculum(storage)).toBe("scaleDegrees");
      expect(makePath(storage).curriculum).toBe(scaleDegrees);
    });

    it("ignores an unknown curriculum", () => {
      const practicePath = makePath(classicStorage());
      practicePath.selectCurriculum("unknown", new SessionHistory(), utc);
      expect(practicePath.curriculum).toBe(classicLevels);
    });

    it("keeps each curriculum's own progress when switching", () => {
      const storage = classicStorage();
      const practicePath = makePath(storage);
      practicePath.selectCurriculum("scaleDegrees", new SessionHistory(), utc);
      const history = new SessionHistory();
      pass(practicePath, degreesCourses[0], history);
      expect(practicePath.progress.passedCourseIDs).toEqual(["scaleDegrees.1"]);
      practicePath.selectCurriculum("classic", new SessionHistory(), utc);
      expect(practicePath.progress.passedCourseIDs).toEqual([]);
      pass(practicePath, levels[1], history);
      practicePath.selectCurriculum("scaleDegrees", new SessionHistory(), utc);
      expect(practicePath.progress.passedCourseIDs).toEqual(["scaleDegrees.1"]);
      expect(Object.keys(savedProgress(storage)).sort()).toEqual(["classic", "scaleDegrees"]);
    });
  });

  describe("checking the saved history", () => {
    const met = () => new SessionHistory(passingSessions(levels[0]));
    const unmet = () => new SessionHistory(passingSessions(levels[0]).slice(0, 2));

    it("passes on load a course whose rule the history already meets, and saves it", () => {
      const storage = classicStorage();
      const practicePath = makePath(storage, met());
      expect(practicePath.progress.passedCourseIDs).toEqual([levels[0].id]);
      expect(practicePath.selectedCourse).toBe(levels[1]);
      expect(makePath(storage).progress).toEqual(practicePath.progress);
    });

    it("changes and saves nothing on load when the history doesn't meet the rule", () => {
      const storage = classicStorage();
      const practicePath = makePath(storage, unmet());
      expect(practicePath.progress).toEqual({ passedCourseIDs: [], masteredExercises: {} });
      expect(storage.getItem("earTrainer.curriculumProgress")).toBeNull();
    });

    it("moves a chosen course that the history passes on load to the suggestion", () => {
      const storage = classicStorage();
      storage.setItem("earTrainer.selectedCourse", JSON.stringify(levels[0].id));
      expect(makePath(storage, met()).selectedCourse).toBe(levels[1]);
      expect(makePath(storage).selectedCourse).toBe(levels[1]);
    });

    it("checks the new curriculum when switching", () => {
      const practicePath = makePath(new FakeStorage());
      practicePath.selectCurriculum("classic", unmet(), utc);
      expect(practicePath.progress.passedCourseIDs).toEqual([]);
      practicePath.selectCurriculum("scaleDegrees", unmet(), utc);
      practicePath.selectCurriculum("classic", met(), utc);
      expect(practicePath.progress.passedCourseIDs).toEqual([levels[0].id]);
      expect(practicePath.selectedCourse).toBe(levels[1]);
    });
  });
});
