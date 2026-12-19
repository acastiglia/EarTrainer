import { describe, expect, it } from "vitest";
import {
  builtInNoteSets,
  cadenceEvents,
  decodeCustomNoteSets,
  defaultNoteSetTitle,
  encodeCustomNoteSets,
  isCustomNoteSetID,
  makeNoteSet,
  needsTwoOctaves,
  noteEvent,
  noteSetPreviewEventsInKey,
  practiceKeyboardRange,
  resolveNoteSet,
} from "../src/core";
import type { PresetNote } from "../src/core";

const note = (degree: PresetNote["degree"], octave = 0): PresetNote => ({ degree, octave });
const miFaTi = makeNoteSet("custom-1", "Mi, Fa, Ti", [note(4), note(5), note(11)])!;

describe("isCustomNoteSetID", () => {
  it("recognises the custom prefix, which no built-in id has", () => {
    expect(isCustomNoteSetID("custom-abc")).toBe(true);
    expect(builtInNoteSets.some((noteSet) => isCustomNoteSetID(noteSet.id))).toBe(false);
  });
});

describe("decodeCustomNoteSets", () => {
  it("round-trips encoded sets", () => {
    const withUpperRe = makeNoteSet("custom-2", "Practice", [note(0), note(2, 1)])!;
    expect(decodeCustomNoteSets(encodeCustomNoteSets([miFaTi, withUpperRe]))).toEqual([miFaTi, withUpperRe]);
  });

  it("encodes only the id, title and notes", () => {
    expect(JSON.parse(encodeCustomNoteSets([miFaTi]))).toEqual([{ id: "custom-1", title: "Mi, Fa, Ti", notes: miFaTi.notes }]);
  });

  it("decodes nothing from malformed JSON or a non-array", () => {
    expect(decodeCustomNoteSets("")).toEqual([]);
    expect(decodeCustomNoteSets("{not json")).toEqual([]);
    expect(decodeCustomNoteSets(JSON.stringify({ id: "custom-1" }))).toEqual([]);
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

describe("needsTwoOctaves", () => {
  it("is true only for octave-1 notes other than upper do", () => {
    expect(needsTwoOctaves(miFaTi)).toBe(false);
    expect(needsTwoOctaves(makeNoteSet("custom-1", "", [note(0), note(4), note(0, 1)])!)).toBe(false);
    expect(needsTwoOctaves(makeNoteSet("custom-1", "", [note(0), note(2, 1)])!)).toBe(true);
  });
});

describe("noteSetPreviewEventsInKey", () => {
  it("plays a cadence, a rest, then the notes ascending", () => {
    expect(noteSetPreviewEventsInKey([note(2, 1), note(4), note(0)], 3, 0.5)).toEqual([
      ...cadenceEvents(3, 0.5),
      noteEvent([63], 2.5, 0.5),
      noteEvent([67], 3, 0.5),
      noteEvent([77], 3.5, 0.5),
    ]);
  });
});
