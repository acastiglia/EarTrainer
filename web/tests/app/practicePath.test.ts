import { describe, expect, it } from "vitest";
import { SessionHistory, exerciseIdentityOf, fixedUtcOffset, scaleDegrees } from "../../src/core";
import type { Lesson, CourseProgress } from "../../src/core";
import { PracticePath } from "../../src/app/practicePath";
import { FakeStorage, lessonSessionRecord, otherCourse, passingSessions } from "./fakes";

const levels = scaleDegrees.lessons;
const utc = fixedUtcOffset(0);

const makePath = (storage: Storage, history = new SessionHistory()) => new PracticePath(storage, history, utc);

/** Records the lesson's passing sessions, as at the end of the last one. */
function pass(practicePath: PracticePath, level: Lesson, history = new SessionHistory()): Lesson[] {
  const sessions = passingSessions(level);
  for (const session of sessions) history.add(session);
  return practicePath.recordSession(sessions.at(-1)!, history, utc).passedLessons;
}

describe("PracticePath", () => {
  it("starts new learners on the path at the first lesson", () => {
    const practicePath = makePath(new FakeStorage());
    expect(practicePath.mode).toBe("path");
    expect(practicePath.course).toBe(scaleDegrees);
    expect(practicePath.progress.passedLessonIDs).toEqual([]);
    expect(practicePath.suggestedLesson).toBe(levels[0]);
    expect(practicePath.selectedLesson).toBe(levels[0]);
  });

  it("saves the mode", () => {
    const storage = new FakeStorage();
    makePath(storage).setMode("free");
    expect(makePath(storage).mode).toBe("free");
  });

  it("selects and saves a chosen level", () => {
    const storage = new FakeStorage();
    makePath(storage).selectLesson(levels[4].id);
    expect(makePath(storage).selectedLesson).toBe(levels[4]);
  });

  it("ignores a level that isn't on the path", () => {
    const practicePath = makePath(new FakeStorage());
    practicePath.selectLesson(levels[4].id);
    practicePath.selectLesson("scaleDegrees.99");
    expect(practicePath.selectedLesson).toBe(levels[4]);
  });

  it("follows the suggestion when the saved choice names no lesson", () => {
    const storage = new FakeStorage();
    storage.setItem("earTrainer.selectedLesson", JSON.stringify("scaleDegrees.99"));
    expect(makePath(storage).selectedLesson).toBe(levels[0]);
  });

  it("passes the levels a session newly meets and saves them", () => {
    const storage = new FakeStorage();
    const practicePath = makePath(storage);
    expect(pass(practicePath, levels[0])).toEqual([levels[0]]);
    expect(practicePath.progress.passedLessonIDs).toEqual([levels[0].id]);
    expect(makePath(storage).progress.passedLessonIDs).toEqual([levels[0].id]);
  });

  it("passes nothing while the rule isn't met", () => {
    const practicePath = makePath(new FakeStorage());
    const session = lessonSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z");
    expect(practicePath.recordSession(session, new SessionHistory([session]), utc)).toEqual({ passedLessons: [], masteredExercises: [] });
    expect(practicePath.progress.passedLessonIDs).toEqual([]);
  });

  it("moves the selection to the next suggestion when the suggested level is passed", () => {
    const practicePath = makePath(new FakeStorage());
    pass(practicePath, levels[0]);
    expect(practicePath.selectedLesson).toBe(levels[1]);
  });

  it("moves a chosen level that is passed to the suggestion", () => {
    const storage = new FakeStorage();
    const practicePath = makePath(storage);
    practicePath.selectLesson(levels[3].id);
    pass(practicePath, levels[3]);
    expect(practicePath.selectedLesson).toBe(levels[4]);
    expect(makePath(storage).selectedLesson).toBe(levels[4]);
  });

  it("keeps a chosen level when another level is passed", () => {
    const practicePath = makePath(new FakeStorage());
    practicePath.selectLesson(levels[3].id);
    pass(practicePath, levels[0]);
    expect(practicePath.selectedLesson).toBe(levels[3]);
  });

  it("keeps a passed level chosen for review", () => {
    const practicePath = makePath(new FakeStorage());
    const history = new SessionHistory();
    pass(practicePath, levels[0], history);
    pass(practicePath, levels[1], history);
    practicePath.selectLesson(levels[0].id);
    pass(practicePath, levels[2], history);
    expect(practicePath.selectedLesson).toBe(levels[0]);
  });

  it("follows the suggestion again once the suggested level is chosen", () => {
    const practicePath = makePath(new FakeStorage());
    practicePath.selectLesson(levels[3].id);
    practicePath.selectLesson(levels[0].id);
    pass(practicePath, levels[0]);
    expect(practicePath.selectedLesson).toBe(levels[1]);
  });

  it("selects the last lesson once every lesson is passed", () => {
    const storage = new FakeStorage();
    const progress = { passedLessonIDs: levels.map(({ id }) => id), masteredExercises: {} };
    storage.setItem("earTrainer.courseProgress", JSON.stringify({ scaleDegrees: progress }));
    const practicePath = makePath(storage);
    expect(practicePath.suggestedLesson).toBeUndefined();
    expect(practicePath.selectedLesson).toBe(levels.at(-1));
  });

  it("forgets the progress and the chosen level on reset, keeping the mode", () => {
    const storage = new FakeStorage();
    const practicePath = makePath(storage);
    practicePath.setMode("free");
    pass(practicePath, levels[0]);
    practicePath.selectLesson(levels[5].id);
    practicePath.reset();
    const reloaded = makePath(storage);
    for (const state of [practicePath, reloaded]) {
      expect(state.progress.passedLessonIDs).toEqual([]);
      expect(state.selectedLesson).toBe(levels[0]);
      expect(state.mode).toBe("free");
    }
  });

  it("has Scale degrees as the only built-in course", () => {
    expect(makePath(new FakeStorage()).courses).toEqual([scaleDegrees]);
  });

  describe("choosing among several courses", () => {
    const courses = [scaleDegrees, otherCourse];
    const makeChoice = (storage: Storage, history = new SessionHistory()) => new PracticePath(storage, history, utc, courses);

    it("starts on the first, saves a switch and follows the new course's suggestion", () => {
      const storage = new FakeStorage();
      const practicePath = makeChoice(storage);
      expect(practicePath.course).toBe(scaleDegrees);
      practicePath.selectLesson(levels[4].id);
      practicePath.selectCourse("other", new SessionHistory(), utc);
      expect(practicePath.selectedLesson).toBe(otherCourse.lessons[0]);
      expect(makeChoice(storage).course).toBe(otherCourse);
    });

    it("ignores an unknown course, and falls back to the first when the saved one is gone", () => {
      const storage = new FakeStorage();
      const practicePath = makeChoice(storage);
      practicePath.selectCourse("unknown", new SessionHistory(), utc);
      expect(practicePath.course).toBe(scaleDegrees);
      practicePath.selectCourse("other", new SessionHistory(), utc);
      expect(makePath(storage).course).toBe(scaleDegrees);
    });

    it("keeps each course's own progress when switching", () => {
      const practicePath = makeChoice(new FakeStorage());
      pass(practicePath, levels[0]);
      practicePath.selectCourse("other", new SessionHistory(), utc);
      expect(practicePath.progress.passedLessonIDs).toEqual([]);
      practicePath.selectCourse("scaleDegrees", new SessionHistory(), utc);
      expect(practicePath.progress.passedLessonIDs).toEqual([levels[0].id]);
    });

    it("checks the history when switching", () => {
      const practicePath = makeChoice(new FakeStorage());
      practicePath.selectCourse("other", new SessionHistory(passingSessions(levels[0])), utc);
      expect(practicePath.progress.passedLessonIDs).toEqual(["other.1"]);
      expect(practicePath.selectedLesson).toBe(otherCourse.lessons[1]);
    });
  });

  describe("progress on the removed Classic levels", () => {
    const identityOf = (lesson: Lesson) => exerciseIdentityOf(lesson.exercises[0]);
    const earlier = "2026-12-01T09:00:00.000Z";
    const later = "2026-12-10T09:00:00.000Z";

    /** Storage of a learner on lesson 3 of Classic levels, with `degrees` as their Scale degrees progress. */
    function classicStorage(degrees?: CourseProgress): FakeStorage {
      const storage = new FakeStorage();
      const classic = {
        passedLessonIDs: ["majorKeys.1", "majorKeys.2"],
        masteredExercises: { [identityOf(levels[0])]: earlier, [identityOf(levels[1])]: earlier },
      };
      storage.setItem("earTrainer.course", JSON.stringify("classic"));
      storage.setItem("earTrainer.selectedLesson", JSON.stringify("majorKeys.3"));
      storage.setItem("earTrainer.courseProgress", JSON.stringify({ classic, ...(degrees && { scaleDegrees: degrees }) }));
      return storage;
    }

    it("passes the lessons that share the mastered exercises, without the sessions in the history", () => {
      const storage = classicStorage();
      for (const practicePath of [makePath(storage), makePath(storage)]) {
        expect(practicePath.progress).toEqual({
          passedLessonIDs: [levels[0].id, levels[1].id],
          masteredExercises: { [identityOf(levels[0])]: earlier, [identityOf(levels[1])]: earlier },
        });
        expect(practicePath.course).toBe(scaleDegrees);
        expect(practicePath.selectedLesson).toBe(levels[2]);
      }
    });

    it("adds to Scale degrees progress, keeping its mastery times", () => {
      const degrees = { passedLessonIDs: [levels[0].id], masteredExercises: { [identityOf(levels[0])]: later } };
      const { progress } = makePath(classicStorage(degrees));
      expect(progress.passedLessonIDs).toEqual([levels[0].id, levels[1].id]);
      expect(progress.masteredExercises).toEqual({ [identityOf(levels[0])]: later, [identityOf(levels[1])]: earlier });
    });

    it("carries over once, so a reset stays reset", () => {
      const storage = classicStorage();
      makePath(storage).reset();
      expect(makePath(storage).progress).toEqual({ passedLessonIDs: [], masteredExercises: {} });
    });

    it("drops malformed Classic levels progress, keeping Scale degrees'", () => {
      const storage = new FakeStorage();
      const degrees = { passedLessonIDs: [levels[0].id], masteredExercises: { [identityOf(levels[0])]: later } };
      storage.setItem("earTrainer.courseProgress", JSON.stringify({ classic: { passedLessonIDs: 3 }, scaleDegrees: degrees }));
      expect(makePath(storage).progress).toEqual(degrees);
      expect(JSON.parse(storage.getItem("earTrainer.courseProgress")!)).toEqual({ scaleDegrees: degrees });
    });
  });

  describe("data saved before courses and lessons were renamed", () => {
    const mastered = { [exerciseIdentityOf(levels[0].exercises[0])]: "2026-12-01T09:00:00.000Z" };
    const oldKeys = ["earTrainer.curriculumProgress", "earTrainer.curriculum", "earTrainer.selectedCourse"];

    function oldStorage(courseID = "scaleDegrees"): FakeStorage {
      const storage = new FakeStorage();
      const progress = { [courseID]: { passedCourseIDs: [levels[0].id], masteredExercises: mastered } };
      storage.setItem("earTrainer.curriculumProgress", JSON.stringify(progress));
      storage.setItem("earTrainer.curriculum", JSON.stringify(courseID));
      storage.setItem("earTrainer.selectedCourse", JSON.stringify(levels[4].id));
      return storage;
    }

    it("keeps the progress and the chosen lesson, and drops the old keys", () => {
      const storage = oldStorage();
      for (const practicePath of [makePath(storage), makePath(storage)]) {
        expect(practicePath.progress).toEqual({ passedLessonIDs: [levels[0].id], masteredExercises: mastered });
        expect(practicePath.selectedLesson).toBe(levels[4]);
      }
      expect(storage.getItem("earTrainer.course")).toBe('"scaleDegrees"');
      expect(oldKeys.filter((key) => storage.items.has(key))).toEqual([]);
    });

    it("carries over what was mastered on Classic levels", () => {
      const { course, progress } = makePath(oldStorage("classic"));
      expect(course).toBe(scaleDegrees);
      expect(progress).toEqual({ passedLessonIDs: [levels[0].id], masteredExercises: mastered });
    });

    it("prefers data already saved under the new keys", () => {
      const storage = oldStorage();
      storage.setItem("earTrainer.courseProgress", "{}");
      expect(makePath(storage).progress).toEqual({ passedLessonIDs: [], masteredExercises: {} });
    });

    it("drops malformed old data", () => {
      const storage = new FakeStorage();
      storage.setItem(oldKeys[0], JSON.stringify({ scaleDegrees: null }));
      storage.setItem(oldKeys[1], "{");
      storage.setItem(oldKeys[2], "3");
      expect(makePath(storage).selectedLesson).toBe(levels[0]);
      expect(oldKeys.filter((key) => storage.items.has(key))).toEqual([]);
    });

    it("keeps the old data when the new can't be saved", () => {
      const storage = oldStorage();
      storage.failWrites = true;
      makePath(storage);
      storage.failWrites = false;
      expect(makePath(storage).progress.passedLessonIDs).toEqual([levels[0].id]);
    });
  });

  describe("checking the saved history", () => {
    const met = () => new SessionHistory(passingSessions(levels[0]));
    const unmet = () => new SessionHistory(passingSessions(levels[0]).slice(0, 2));

    it("passes on load a lesson whose rule the history already meets, and saves it", () => {
      const storage = new FakeStorage();
      const practicePath = makePath(storage, met());
      expect(practicePath.progress.passedLessonIDs).toEqual([levels[0].id]);
      expect(practicePath.selectedLesson).toBe(levels[1]);
      expect(makePath(storage).progress).toEqual(practicePath.progress);
    });

    it("changes and saves nothing on load when the history doesn't meet the rule", () => {
      const storage = new FakeStorage();
      const practicePath = makePath(storage, unmet());
      expect(practicePath.progress).toEqual({ passedLessonIDs: [], masteredExercises: {} });
      expect(storage.getItem("earTrainer.courseProgress")).toBeNull();
    });

    it("moves a chosen lesson that the history passes on load to the suggestion", () => {
      const storage = new FakeStorage();
      storage.setItem("earTrainer.selectedLesson", JSON.stringify(levels[0].id));
      expect(makePath(storage, met()).selectedLesson).toBe(levels[1]);
      expect(makePath(storage).selectedLesson).toBe(levels[1]);
    });
  });
});
