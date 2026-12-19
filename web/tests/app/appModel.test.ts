import { describe, expect, it } from "vitest";
import { ScaleDegree as D, defaultPracticeSettings, makeNoteSet } from "../../src/core";
import { AppModel } from "../../src/app/appModel";
import { changeEvent } from "../../src/app/contracts";
import { FakePlayer, FakeStorage, sampleSessionRecord } from "./fakes";

function makeModel(storage = new FakeStorage()) {
  const model = new AppModel(storage, new FakePlayer());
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
});
