import { describe, expect, it } from "vitest";
import { ScaleDegree as D, SessionHistory, classicLevels, coreExercises, defaultPracticeSettings, fixedUtcOffset, makeNoteSet, scaleDegrees } from "../../src/core";
import { AppModel } from "../../src/app/appModel";
import { changeEvent } from "../../src/app/contracts";
import { saveSessionHistory } from "../../src/app/storage";
import { FakePlayer, FakeStorage, classicStorage, courseSessionRecord, passingSessions, sampleSessionRecord } from "./fakes";

function makeModel(storage = new FakeStorage(), utcOffset = fixedUtcOffset(0)) {
  const model = new AppModel(storage, new FakePlayer(), utcOffset);
  let changes = 0;
  model.addEventListener(changeEvent, () => changes++);
  return { model, storage, changes: () => changes };
}

describe("AppModel", () => {
  it("starts with default settings and empty statistics", () => {
    const { model } = makeModel();
    expect(model.settings).toEqual(defaultPracticeSettings);
    expect(model.statistics.isEmpty).toBe(true);
  });

  it("merges, saves and announces settings changes", () => {
    const { model, storage, changes } = makeModel();
    model.updateSettings({ noteDuration: 0.4 });
    expect(model.settings).toEqual({ ...defaultPracticeSettings, noteDuration: 0.4 });
    expect(changes()).toBe(1);
    expect(makeModel(storage).model.settings.noteDuration).toBe(0.4);
  });

  it("records, saves and announces answers", () => {
    const { model, storage, changes } = makeModel();
    model.record(D.one, D.two);
    expect(changes()).toBe(1);
    expect(makeModel(storage).model.statistics.recordFor(D.one).attempts).toBe(1);
  });

  it("resets statistics and saves the empty state", () => {
    const { model, storage, changes } = makeModel();
    model.record(D.one, D.one);
    model.resetStatistics();
    expect(changes()).toBe(2);
    expect(makeModel(storage).model.statistics.isEmpty).toBe(true);
  });

  it("records, saves and announces sessions", () => {
    const { model, storage, changes } = makeModel();
    const record = sampleSessionRecord("a");
    model.recordSession(record);
    expect(model.sessionHistory.records).toEqual([record]);
    expect(changes()).toBe(1);
    expect(makeModel(storage).model.sessionHistory.records).toEqual([record]);
  });

  it("clears the session history when resetting", () => {
    const { model, storage } = makeModel();
    model.recordSession(sampleSessionRecord("a"));
    model.resetStatistics();
    expect(model.sessionHistory.records).toEqual([]);
    expect(makeModel(storage).model.sessionHistory.records).toEqual([]);
  });

  describe("custom note sets", () => {
    const miFaTi = makeNoteSet("custom-1", "Mi, Fa, Ti", [{ degree: 4, octave: 0 }, { degree: 5, octave: 0 }, { degree: 11, octave: 0 }])!;
    const reSol = makeNoteSet("custom-2", "Re, Sol", [{ degree: 2, octave: 0 }, { degree: 7, octave: 0 }])!;

    it("starts with none and the default set selected", () => {
      const { model } = makeModel();
      expect(model.customNoteSets).toEqual([]);
      expect(model.noteSet.id).toBe("doMiSol");
    });

    it("saves a new set, selects it and announces the change", () => {
      const { model, storage, changes } = makeModel();
      model.saveNoteSet(miFaTi);
      expect(model.customNoteSets).toEqual([miFaTi]);
      expect(model.noteSet).toBe(miFaTi);
      expect(changes()).toBe(1);
      const reloaded = makeModel(storage).model;
      expect(reloaded.customNoteSets).toEqual([miFaTi]);
      expect(reloaded.noteSet).toEqual(miFaTi);
    });

    it("replaces a set with the same id in place", () => {
      const { model } = makeModel();
      model.saveNoteSet(miFaTi);
      model.saveNoteSet(reSol);
      const renamed = { ...miFaTi, title: "Tendency tones" };
      model.saveNoteSet(renamed);
      expect(model.customNoteSets).toEqual([renamed, reSol]);
      expect(model.noteSet).toBe(renamed);
    });

    it("falls back to Do, Mi, Sol when the selected set is deleted", () => {
      const { model, storage } = makeModel();
      model.saveNoteSet(miFaTi);
      model.deleteNoteSet(miFaTi.id);
      expect(model.customNoteSets).toEqual([]);
      expect(model.settings.noteSetID).toBe("doMiSol");
      expect(makeModel(storage).model.customNoteSets).toEqual([]);
    });

    it("keeps the selection when another set is deleted", () => {
      const { model, changes } = makeModel();
      model.saveNoteSet(miFaTi);
      model.saveNoteSet(reSol);
      model.deleteNoteSet(miFaTi.id);
      expect(model.customNoteSets).toEqual([reSol]);
      expect(model.noteSet).toBe(reSol);
      expect(changes()).toBe(3);
    });

    it("falls back to Do, Mi, Sol when the saved id names no set", () => {
      const { model } = makeModel();
      model.updateSettings({ noteSetID: "custom-gone" });
      expect(model.noteSet.id).toBe("doMiSol");
    });
  });

  describe("the path", () => {
    const levels = classicLevels.courses;

    it("starts new learners on Scale degrees at the first course", () => {
      const { model } = makeModel();
      expect(model.practiceMode).toBe("path");
      expect(model.curriculum).toBe(scaleDegrees);
      expect(model.curricula).toEqual([scaleDegrees, classicLevels]);
      expect(model.selectedCourse).toBe(scaleDegrees.courses[0]);
    });

    it("starts learners who chose Classic levels at its first course", () => {
      const { model } = makeModel(classicStorage());
      expect(model.curriculum).toBe(classicLevels);
      expect(model.curriculumProgress).toEqual({ passedCourseIDs: [], masteredExercises: {} });
      expect(model.suggestedCourse).toBe(levels[0]);
      expect(model.selectedCourse).toBe(levels[0]);
    });

    it("saves and announces the practice mode", () => {
      const { model, storage, changes } = makeModel();
      model.setPracticeMode("free");
      expect(changes()).toBe(1);
      expect(makeModel(storage).model.practiceMode).toBe("free");
    });

    it("saves and announces a chosen curriculum, keeping each one's progress and checking the history", () => {
      const { model, storage, changes } = makeModel(classicStorage());
      for (const session of passingSessions(levels[0])) model.recordSession(session);
      model.selectCurriculum("scaleDegrees");
      expect(changes()).toBe(4);
      expect(model.curriculum).toBe(scaleDegrees);
      expect(model.curriculumProgress.passedCourseIDs).toEqual([scaleDegrees.courses[0].id]);
      expect(makeModel(storage).model.curriculum).toBe(scaleDegrees);
      model.selectCurriculum("classic");
      expect(model.curriculumProgress.passedCourseIDs).toEqual([levels[0].id]);
    });

    it("saves and announces a chosen course", () => {
      const { model, storage, changes } = makeModel(classicStorage());
      model.selectCourse(levels[2].id);
      expect(model.selectedCourse).toBe(levels[2]);
      expect(changes()).toBe(1);
      expect(makeModel(storage).model.selectedCourse).toBe(levels[2]);
    });

    it("returns and saves the courses a recorded session passes and the exercises it masters", () => {
      const { model, storage } = makeModel(classicStorage());
      const [first, second, third] = passingSessions(levels[0]);
      expect(model.recordSession(first)).toEqual({ passedCourses: [], masteredExercises: [] });
      expect(model.recordSession(second)).toEqual({ passedCourses: [], masteredExercises: [] });
      expect(model.recordSession(third)).toEqual({ passedCourses: [levels[0]], masteredExercises: [levels[0].exercises[0]] });
      expect(model.selectedCourse).toBe(levels[1]);
      expect(makeModel(storage).model.curriculumProgress.passedCourseIDs).toEqual([levels[0].id]);
    });

    it("counts days in the learner's time zone", () => {
      const lateEvening = courseSessionRecord("a", levels[0], "2026-12-18T23:30:00.000Z");
      const nextMorning = courseSessionRecord("b", levels[0], "2026-12-19T00:30:00.000Z");
      const inUTC = makeModel(new FakeStorage(), fixedUtcOffset(0)).model;
      const inNewYork = makeModel(new FakeStorage(), fixedUtcOffset(-300)).model;
      for (const model of [inUTC, inNewYork]) {
        model.recordSession(lateEvening);
        model.recordSession(nextMorning);
      }
      const exercise = coreExercises(levels[0])[0];
      expect(inUTC.masteryProgress(exercise).days).toBe(2);
      expect(inNewYork.masteryProgress(exercise).days).toBe(1);
    });

    it("introduces each exercise type until it is dismissed or practised", () => {
      const { model, storage, changes } = makeModel();
      expect(model.isExerciseTypeIntroduced("dictation")).toBe(false);
      model.markExerciseTypeIntroduced("dictation");
      expect(changes()).toBe(1);
      expect(model.isExerciseTypeIntroduced("dictation")).toBe(true);
      expect(makeModel(storage).model.isExerciseTypeIntroduced("dictation")).toBe(true);
    });

    it("counts a type as introduced once it has been practised", () => {
      const { model } = makeModel();
      model.recordSession(courseSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z"));
      expect(model.isExerciseTypeIntroduced("dictation")).toBe(true);
    });

    it("clears the curriculum progress and the chosen course when resetting", () => {
      const { model, storage } = makeModel(classicStorage());
      for (const session of passingSessions(levels[0])) model.recordSession(session);
      model.selectCourse(levels[4].id);
      model.resetStatistics();
      expect(model.curriculumProgress).toEqual({ passedCourseIDs: [], masteredExercises: {} });
      expect(model.selectedCourse).toBe(levels[0]);
      expect(makeModel(storage).model.curriculumProgress.passedCourseIDs).toEqual([]);
    });

    it("passes a course on load when the saved history already meets its rule", () => {
      const storage = classicStorage();
      saveSessionHistory(storage, new SessionHistory(passingSessions(levels[0])));
      const { model } = makeModel(storage);
      expect(model.curriculumProgress.passedCourseIDs).toEqual([levels[0].id]);
      expect(model.selectedCourse).toBe(levels[1]);
    });

    it("clears progress found in the history when resetting, in every curriculum", () => {
      const storage = classicStorage();
      saveSessionHistory(storage, new SessionHistory(passingSessions(levels[0])));
      const { model } = makeModel(storage);
      model.selectCurriculum("scaleDegrees");
      expect(model.curriculumProgress.passedCourseIDs).toEqual([scaleDegrees.courses[0].id]);
      model.resetStatistics();
      for (const state of [model, makeModel(storage).model]) {
        for (const id of ["scaleDegrees", "classic", "scaleDegrees"]) {
          state.selectCurriculum(id);
          expect(state.curriculumProgress).toEqual({ passedCourseIDs: [], masteredExercises: {} });
        }
      }
    });
  });
});
