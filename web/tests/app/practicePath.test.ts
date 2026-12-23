import { describe, expect, it } from "vitest";
import { SessionHistory, exerciseIdentityOf, fixedUtcOffset, scaleDegrees } from "../../src/core";
import type { Course, CurriculumProgress } from "../../src/core";
import { PracticePath } from "../../src/app/practicePath";
import { FakeStorage, courseSessionRecord, otherCurriculum, passingSessions } from "./fakes";

const levels = scaleDegrees.courses;
const utc = fixedUtcOffset(0);

const makePath = (storage: Storage, history = new SessionHistory()) => new PracticePath(storage, history, utc);

/** Records the course's passing sessions, as at the end of the last one. */
function pass(practicePath: PracticePath, level: Course, history = new SessionHistory()): Course[] {
  const sessions = passingSessions(level);
  for (const session of sessions) history.add(session);
  return practicePath.recordSession(sessions.at(-1)!, history, utc).passedCourses;
}

describe("PracticePath", () => {
  it("starts new learners on the path at the first course", () => {
    const practicePath = makePath(new FakeStorage());
    expect(practicePath.mode).toBe("path");
    expect(practicePath.curriculum).toBe(scaleDegrees);
    expect(practicePath.progress.passedCourseIDs).toEqual([]);
    expect(practicePath.suggestedCourse).toBe(levels[0]);
    expect(practicePath.selectedCourse).toBe(levels[0]);
  });

  it("saves the mode", () => {
    const storage = new FakeStorage();
    makePath(storage).setMode("free");
    expect(makePath(storage).mode).toBe("free");
  });

  it("selects and saves a chosen level", () => {
    const storage = new FakeStorage();
    makePath(storage).selectCourse(levels[4].id);
    expect(makePath(storage).selectedCourse).toBe(levels[4]);
  });

  it("ignores a level that isn't on the path", () => {
    const practicePath = makePath(new FakeStorage());
    practicePath.selectCourse(levels[4].id);
    practicePath.selectCourse("scaleDegrees.99");
    expect(practicePath.selectedCourse).toBe(levels[4]);
  });

  it("follows the suggestion when the saved choice names no course", () => {
    const storage = new FakeStorage();
    storage.setItem("earTrainer.selectedCourse", JSON.stringify("scaleDegrees.99"));
    expect(makePath(storage).selectedCourse).toBe(levels[0]);
  });

  it("passes the levels a session newly meets and saves them", () => {
    const storage = new FakeStorage();
    const practicePath = makePath(storage);
    expect(pass(practicePath, levels[0])).toEqual([levels[0]]);
    expect(practicePath.progress.passedCourseIDs).toEqual([levels[0].id]);
    expect(makePath(storage).progress.passedCourseIDs).toEqual([levels[0].id]);
  });

  it("passes nothing while the rule isn't met", () => {
    const practicePath = makePath(new FakeStorage());
    const session = courseSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z");
    expect(practicePath.recordSession(session, new SessionHistory([session]), utc)).toEqual({ passedCourses: [], masteredExercises: [] });
    expect(practicePath.progress.passedCourseIDs).toEqual([]);
  });

  it("moves the selection to the next suggestion when the suggested level is passed", () => {
    const practicePath = makePath(new FakeStorage());
    pass(practicePath, levels[0]);
    expect(practicePath.selectedCourse).toBe(levels[1]);
  });

  it("moves a chosen level that is passed to the suggestion", () => {
    const storage = new FakeStorage();
    const practicePath = makePath(storage);
    practicePath.selectCourse(levels[3].id);
    pass(practicePath, levels[3]);
    expect(practicePath.selectedCourse).toBe(levels[4]);
    expect(makePath(storage).selectedCourse).toBe(levels[4]);
  });

  it("keeps a chosen level when another level is passed", () => {
    const practicePath = makePath(new FakeStorage());
    practicePath.selectCourse(levels[3].id);
    pass(practicePath, levels[0]);
    expect(practicePath.selectedCourse).toBe(levels[3]);
  });

  it("keeps a passed level chosen for review", () => {
    const practicePath = makePath(new FakeStorage());
    const history = new SessionHistory();
    pass(practicePath, levels[0], history);
    pass(practicePath, levels[1], history);
    practicePath.selectCourse(levels[0].id);
    pass(practicePath, levels[2], history);
    expect(practicePath.selectedCourse).toBe(levels[0]);
  });

  it("follows the suggestion again once the suggested level is chosen", () => {
    const practicePath = makePath(new FakeStorage());
    practicePath.selectCourse(levels[3].id);
    practicePath.selectCourse(levels[0].id);
    pass(practicePath, levels[0]);
    expect(practicePath.selectedCourse).toBe(levels[1]);
  });

  it("selects the last course once every course is passed", () => {
    const storage = new FakeStorage();
    const progress = { passedCourseIDs: levels.map(({ id }) => id), masteredExercises: {} };
    storage.setItem("earTrainer.curriculumProgress", JSON.stringify({ scaleDegrees: progress }));
    const practicePath = makePath(storage);
    expect(practicePath.suggestedCourse).toBeUndefined();
    expect(practicePath.selectedCourse).toBe(levels.at(-1));
  });

  it("forgets the progress and the chosen level on reset, keeping the mode", () => {
    const storage = new FakeStorage();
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

  it("has Scale degrees as the only built-in curriculum", () => {
    expect(makePath(new FakeStorage()).curricula).toEqual([scaleDegrees]);
  });

  describe("choosing among several curricula", () => {
    const curricula = [scaleDegrees, otherCurriculum];
    const makeChoice = (storage: Storage, history = new SessionHistory()) => new PracticePath(storage, history, utc, curricula);

    it("starts on the first, saves a switch and follows the new curriculum's suggestion", () => {
      const storage = new FakeStorage();
      const practicePath = makeChoice(storage);
      expect(practicePath.curriculum).toBe(scaleDegrees);
      practicePath.selectCourse(levels[4].id);
      practicePath.selectCurriculum("other", new SessionHistory(), utc);
      expect(practicePath.selectedCourse).toBe(otherCurriculum.courses[0]);
      expect(makeChoice(storage).curriculum).toBe(otherCurriculum);
    });

    it("ignores an unknown curriculum, and falls back to the first when the saved one is gone", () => {
      const storage = new FakeStorage();
      const practicePath = makeChoice(storage);
      practicePath.selectCurriculum("unknown", new SessionHistory(), utc);
      expect(practicePath.curriculum).toBe(scaleDegrees);
      practicePath.selectCurriculum("other", new SessionHistory(), utc);
      expect(makePath(storage).curriculum).toBe(scaleDegrees);
    });

    it("keeps each curriculum's own progress when switching", () => {
      const practicePath = makeChoice(new FakeStorage());
      pass(practicePath, levels[0]);
      practicePath.selectCurriculum("other", new SessionHistory(), utc);
      expect(practicePath.progress.passedCourseIDs).toEqual([]);
      practicePath.selectCurriculum("scaleDegrees", new SessionHistory(), utc);
      expect(practicePath.progress.passedCourseIDs).toEqual([levels[0].id]);
    });

    it("checks the history when switching", () => {
      const practicePath = makeChoice(new FakeStorage());
      practicePath.selectCurriculum("other", new SessionHistory(passingSessions(levels[0])), utc);
      expect(practicePath.progress.passedCourseIDs).toEqual(["other.1"]);
      expect(practicePath.selectedCourse).toBe(otherCurriculum.courses[1]);
    });
  });

  describe("progress on the removed Classic levels", () => {
    const identityOf = (course: Course) => exerciseIdentityOf(course.exercises[0]);
    const earlier = "2026-12-01T09:00:00.000Z";
    const later = "2026-12-10T09:00:00.000Z";

    /** Storage of a learner on course 3 of Classic levels, with `degrees` as their Scale degrees progress. */
    function classicStorage(degrees?: CurriculumProgress): FakeStorage {
      const storage = new FakeStorage();
      const classic = {
        passedCourseIDs: ["majorKeys.1", "majorKeys.2"],
        masteredExercises: { [identityOf(levels[0])]: earlier, [identityOf(levels[1])]: earlier },
      };
      storage.setItem("earTrainer.curriculum", JSON.stringify("classic"));
      storage.setItem("earTrainer.selectedCourse", JSON.stringify("majorKeys.3"));
      storage.setItem("earTrainer.curriculumProgress", JSON.stringify({ classic, ...(degrees && { scaleDegrees: degrees }) }));
      return storage;
    }

    it("passes the courses that share the mastered exercises, without the sessions in the history", () => {
      const storage = classicStorage();
      for (const practicePath of [makePath(storage), makePath(storage)]) {
        expect(practicePath.progress).toEqual({
          passedCourseIDs: [levels[0].id, levels[1].id],
          masteredExercises: { [identityOf(levels[0])]: earlier, [identityOf(levels[1])]: earlier },
        });
        expect(practicePath.curriculum).toBe(scaleDegrees);
        expect(practicePath.selectedCourse).toBe(levels[2]);
      }
    });

    it("adds to Scale degrees progress, keeping its mastery times", () => {
      const degrees = { passedCourseIDs: [levels[0].id], masteredExercises: { [identityOf(levels[0])]: later } };
      const { progress } = makePath(classicStorage(degrees));
      expect(progress.passedCourseIDs).toEqual([levels[0].id, levels[1].id]);
      expect(progress.masteredExercises).toEqual({ [identityOf(levels[0])]: later, [identityOf(levels[1])]: earlier });
    });

    it("carries over once, so a reset stays reset", () => {
      const storage = classicStorage();
      makePath(storage).reset();
      expect(makePath(storage).progress).toEqual({ passedCourseIDs: [], masteredExercises: {} });
    });

    it("drops malformed Classic levels progress, keeping Scale degrees'", () => {
      const storage = new FakeStorage();
      const degrees = { passedCourseIDs: [levels[0].id], masteredExercises: { [identityOf(levels[0])]: later } };
      storage.setItem("earTrainer.curriculumProgress", JSON.stringify({ classic: { passedCourseIDs: 3 }, scaleDegrees: degrees }));
      expect(makePath(storage).progress).toEqual(degrees);
      expect(JSON.parse(storage.getItem("earTrainer.curriculumProgress")!)).toEqual({ scaleDegrees: degrees });
    });
  });

  describe("checking the saved history", () => {
    const met = () => new SessionHistory(passingSessions(levels[0]));
    const unmet = () => new SessionHistory(passingSessions(levels[0]).slice(0, 2));

    it("passes on load a course whose rule the history already meets, and saves it", () => {
      const storage = new FakeStorage();
      const practicePath = makePath(storage, met());
      expect(practicePath.progress.passedCourseIDs).toEqual([levels[0].id]);
      expect(practicePath.selectedCourse).toBe(levels[1]);
      expect(makePath(storage).progress).toEqual(practicePath.progress);
    });

    it("changes and saves nothing on load when the history doesn't meet the rule", () => {
      const storage = new FakeStorage();
      const practicePath = makePath(storage, unmet());
      expect(practicePath.progress).toEqual({ passedCourseIDs: [], masteredExercises: {} });
      expect(storage.getItem("earTrainer.curriculumProgress")).toBeNull();
    });

    it("moves a chosen course that the history passes on load to the suggestion", () => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.selectedCourse", JSON.stringify(levels[0].id));
      expect(makePath(storage, met()).selectedCourse).toBe(levels[1]);
      expect(makePath(storage).selectedCourse).toBe(levels[1]);
    });
  });
});
