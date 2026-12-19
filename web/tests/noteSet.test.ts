import { describe, expect, it } from "vitest";
import { ScaleDegree, allScaleDegrees, builtInNoteSet, builtInNoteSets, defaultNoteSet, diatonicDegrees, exerciseIdentity, makeNoteSet } from "../src/core";
import type { PresetNote } from "../src/core";

const note = (degree: ScaleDegree, octave = 0): PresetNote => ({ degree, octave });

describe("NoteSet", () => {
  it("has the built-in ids and titles in order", () => {
    expect(builtInNoteSets.map((set) => set.id)).toEqual(["doMiSol", "doMiSolDo", "doMiSolFaTi", "doReMiFa", "solLaTiDo", "diatonic", "chromatic"]);
    expect(builtInNoteSets.map((set) => set.title)).toEqual([
      "Do, Mi, Sol", "Do, Mi, Sol, Do", "Do, Mi, Sol + Fa, Ti", "Do, Re, Mi, Fa", "Sol, La, Ti, Do", "Diatonic", "Chromatic",
    ]);
    expect(defaultNoteSet.id).toBe("doMiSol");
  });

  it("lists each built-in's notes and degrees", () => {
    const set = (id: string) => builtInNoteSet(id)!;
    expect(set("doMiSol").degrees).toEqual([ScaleDegree.one, ScaleDegree.three, ScaleDegree.five]);
    expect(set("doMiSolDo").degrees).toEqual([ScaleDegree.one, ScaleDegree.three, ScaleDegree.five]);
    expect(set("doMiSolDo").notes).toEqual([note(ScaleDegree.one), note(ScaleDegree.three), note(ScaleDegree.five), note(ScaleDegree.one, 1)]);
    expect(set("diatonic").notes).toEqual(diatonicDegrees.map((degree) => note(degree)));
    expect(set("doMiSolFaTi").notes).toEqual(
      [ScaleDegree.one, ScaleDegree.three, ScaleDegree.four, ScaleDegree.five, ScaleDegree.seven].map((degree) => note(degree)),
    );
    expect(set("doReMiFa").degrees).toEqual([ScaleDegree.one, ScaleDegree.two, ScaleDegree.three, ScaleDegree.four]);
    expect(set("solLaTiDo").degrees).toEqual([ScaleDegree.one, ScaleDegree.five, ScaleDegree.six, ScaleDegree.seven]);
    expect(set("diatonic").degrees).toEqual(diatonicDegrees);
    expect(set("chromatic").degrees).toEqual(allScaleDegrees);
  });

  it("looks up built-ins by id", () => {
    expect(builtInNoteSet("solLaTiDo")?.title).toBe("Sol, La, Ti, Do");
    expect(builtInNoteSet("nope")).toBeUndefined();
    expect(builtInNoteSet("")).toBeUndefined();
  });

  it("sorts notes by pitch above the tonic", () => {
    const set = makeNoteSet("x", "x", [note(ScaleDegree.two, 1), note(ScaleDegree.seven), note(ScaleDegree.one, 1), note(ScaleDegree.three)]);
    expect(set?.notes).toEqual([note(ScaleDegree.three), note(ScaleDegree.seven), note(ScaleDegree.one, 1), note(ScaleDegree.two, 1)]);
    expect(set?.degrees).toEqual([ScaleDegree.one, ScaleDegree.two, ScaleDegree.three, ScaleDegree.seven]);
  });

  it("removes duplicate notes", () => {
    const set = makeNoteSet("x", "x", [note(ScaleDegree.five), note(ScaleDegree.one), note(ScaleDegree.five)]);
    expect(set?.notes).toEqual([note(ScaleDegree.one), note(ScaleDegree.five)]);
  });

  it("rejects fewer than two degrees", () => {
    expect(makeNoteSet("x", "x", [])).toBeUndefined();
    expect(makeNoteSet("x", "x", [note(ScaleDegree.one)])).toBeUndefined();
    expect(makeNoteSet("x", "x", [note(ScaleDegree.one), note(ScaleDegree.one, 1)])).toBeUndefined();
  });

  it("rejects octaves other than 0 and 1", () => {
    expect(makeNoteSet("x", "x", [note(ScaleDegree.one), note(ScaleDegree.three, 2)])).toBeUndefined();
    expect(makeNoteSet("x", "x", [note(ScaleDegree.one), note(ScaleDegree.three, -1)])).toBeUndefined();
    expect(makeNoteSet("x", "x", [note(ScaleDegree.one), note(ScaleDegree.three, 0.5)])).toBeUndefined();
  });
});

describe("exerciseIdentity", () => {
  it("joins the notes, context, cadence frequency and target range", () => {
    expect(exerciseIdentity(builtInNoteSet("doMiSol")!, "cadence", "every", "oneOctave")).toBe("0.0,4.0,7.0|cadence|every|oneOctave");
    expect(exerciseIdentity(builtInNoteSet("doMiSolDo")!, "drone", "every", "twoOctaves")).toBe("0.0,4.0,7.0,0.1|drone|every|twoOctaves");
  });

  it("ignores the note set's id and title", () => {
    const copy = makeNoteSet("custom", "Triad", [note(ScaleDegree.five), note(ScaleDegree.three), note(ScaleDegree.one)])!;
    expect(exerciseIdentity(copy, "cadence", "every", "oneOctave")).toBe(exerciseIdentity(builtInNoteSet("doMiSol")!, "cadence", "every", "oneOctave"));
  });
});
