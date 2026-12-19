import { describe, expect, it } from "vitest";
import { builtInNoteSets, cadenceEvents, makeNoteSet, noteEvent } from "../../src/core";
import type { PresetNote } from "../../src/core";
import {
  defaultNoteSetTitle,
  isCustomNoteSetID,
  loadCustomNoteSets,
  newNoteSetID,
  noteSetPreviewEvents,
  practiceKeyboardRange,
  resolveNoteSet,
  saveCustomNoteSets,
} from "../../src/app/customNoteSets";
import { FakeStorage } from "./fakes";

const note = (degree: PresetNote["degree"], octave = 0): PresetNote => ({ degree, octave });
const miFaTi = makeNoteSet("custom-1", "Mi, Fa, Ti", [note(4), note(5), note(11)])!;

function storageWith(entries: unknown): FakeStorage {
  const storage = new FakeStorage();
  storage.setItem("earTrainer.noteSets", JSON.stringify(entries));
  return storage;
}

describe("custom note set storage", () => {
  it("round-trips note sets under earTrainer.noteSets", () => {
    const storage = new FakeStorage();
    const withUpperRe = makeNoteSet("custom-2", "Practice", [note(0), note(2, 1)])!;
    saveCustomNoteSets(storage, [miFaTi, withUpperRe]);
    expect(storage.items.has("earTrainer.noteSets")).toBe(true);
    expect(loadCustomNoteSets(storage)).toEqual([miFaTi, withUpperRe]);
  });

  it("saves only the id, title and notes", () => {
    const storage = new FakeStorage();
    saveCustomNoteSets(storage, [miFaTi]);
    expect(JSON.parse(storage.getItem("earTrainer.noteSets")!)).toEqual([
      { id: "custom-1", title: "Mi, Fa, Ti", notes: miFaTi.notes },
    ]);
  });

  it("loads nothing when nothing is stored", () => {
    expect(loadCustomNoteSets(new FakeStorage())).toEqual([]);
  });

  it("loads nothing from malformed JSON or a non-array", () => {
    const storage = new FakeStorage();
    storage.setItem("earTrainer.noteSets", "{not json");
    expect(loadCustomNoteSets(storage)).toEqual([]);
    expect(loadCustomNoteSets(storageWith({ id: "custom-1" }))).toEqual([]);
  });

  it("skips invalid entries and keeps the valid ones", () => {
    const valid = { id: "custom-1", title: "Mi, Fa, Ti", notes: miFaTi.notes };
    const storage = storageWith([
      null,
      { id: "custom-2", title: "One degree", notes: [note(0), note(0, 1)] },
      { id: "custom-3", title: "Octave two", notes: [note(0), note(4, 2)] },
      { id: "custom-4", title: "Bad degree", notes: [note(0), { degree: 12, octave: 0 }] },
      { id: "custom-5", notes: miFaTi.notes },
      { id: 6, title: "Numeric id", notes: miFaTi.notes },
      { id: "doMiSol", title: "Built-in id", notes: miFaTi.notes },
      { id: "custom-7", title: "No notes" },
      valid,
      { ...valid, title: "Repeated id" },
    ]);
    expect(loadCustomNoteSets(storage)).toEqual([miFaTi]);
  });

  it("sorts and removes duplicate notes on load", () => {
    const storage = storageWith([{ id: "custom-1", title: "Mi, Fa, Ti", notes: [note(11), note(4), note(5), note(4)] }]);
    expect(loadCustomNoteSets(storage)[0].notes).toEqual(miFaTi.notes);
  });

  it("ignores failed writes", () => {
    const storage = new FakeStorage();
    storage.failWrites = true;
    expect(() => saveCustomNoteSets(storage, [miFaTi])).not.toThrow();
  });
});

describe("newNoteSetID", () => {
  it("prefixes a random id so it can't be a built-in id", () => {
    const id = newNoteSetID(() => "abc");
    expect(id).toBe("custom-abc");
    expect(isCustomNoteSetID(id)).toBe(true);
    expect(builtInNoteSets.some((noteSet) => isCustomNoteSetID(noteSet.id))).toBe(false);
  });

  it("gives a different id each time by default", () => {
    expect(newNoteSetID()).not.toBe(newNoteSetID());
  });
});

describe("resolveNoteSet", () => {
  it("finds built-in sets", () => {
    expect(resolveNoteSet("diatonic", [miFaTi]).id).toBe("diatonic");
  });

  it("finds custom sets", () => {
    expect(resolveNoteSet("custom-1", [miFaTi])).toBe(miFaTi);
  });

  it("falls back to Do, Mi, Sol for a missing or deleted set", () => {
    expect(resolveNoteSet("custom-1", []).id).toBe("doMiSol");
    expect(resolveNoteSet("", [miFaTi]).id).toBe("doMiSol");
  });
});

describe("defaultNoteSetTitle", () => {
  it("names the notes in ascending order, capitalised", () => {
    expect(defaultNoteSetTitle([note(11), note(4), note(5)])).toBe("Mi, Fa, Ti");
  });

  it("names an upper octave note after its degree, as the built-in titles do", () => {
    expect(defaultNoteSetTitle([note(0, 1), note(7), note(0)])).toBe("Do, Sol, Do");
  });

  it("is empty for no notes", () => {
    expect(defaultNoteSetTitle([])).toBe("");
  });
});

describe("practiceKeyboardRange", () => {
  const withNotes = (notes: PresetNote[]) => makeNoteSet("custom-1", "", notes)!;

  it("keeps the setting for sets within one octave", () => {
    expect(practiceKeyboardRange("oneOctave", miFaTi)).toBe("oneOctave");
    expect(practiceKeyboardRange("twoOctaves", miFaTi)).toBe("twoOctaves");
  });

  it("keeps the setting when upper do is the only octave-1 note", () => {
    expect(practiceKeyboardRange("oneOctave", withNotes([note(0), note(7), note(0, 1)]))).toBe("oneOctave");
  });

  it("shows two octaves for any other octave-1 note", () => {
    expect(practiceKeyboardRange("oneOctave", withNotes([note(0), note(2, 1)]))).toBe("twoOctaves");
    expect(practiceKeyboardRange("oneOctave", withNotes([note(0), note(0, 1), note(11, 1)]))).toBe("twoOctaves");
  });

  it("keeps the setting for every built-in set", () => {
    for (const noteSet of builtInNoteSets) expect(practiceKeyboardRange("oneOctave", noteSet)).toBe("oneOctave");
  });
});

describe("noteSetPreviewEvents", () => {
  it("plays a cadence in a random key, a rest, then the notes ascending", () => {
    const events = noteSetPreviewEvents([note(2, 1), note(4), note(0)], 0.5, () => 0.25);
    const key = 3;
    expect(events).toEqual([
      ...cadenceEvents(key, 0.5),
      noteEvent([63], 2.5, 0.5),
      noteEvent([67], 3, 0.5),
      noteEvent([77], 3.5, 0.5),
    ]);
  });
});
