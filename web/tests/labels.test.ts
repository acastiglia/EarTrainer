import { describe, expect, it } from "vitest";
import {
  ScaleDegree,
  allScaleDegrees,
  degreeLabel,
  degreeLabelStyles,
  degreePresets,
  degreesOf,
  notesOf,
  diatonicDegrees,
  labelStyleTitle,
  presetTitle,
} from "../src/core";

describe("Labels", () => {
  it("labels a degree in each style", () => {
    expect(degreeLabel("solfege", ScaleDegree.flatSix, 1)).toBe("le");
    expect(degreeLabel("number", ScaleDegree.flatSix, 1)).toBe("♭6");
    expect(degreeLabel("noteName", ScaleDegree.flatSix, 1)).toBe("B𝄫");
  });

  it("titles the styles", () => {
    expect(degreeLabelStyles.map(labelStyleTitle)).toEqual(["Solfège", "Numbers", "Note names"]);
  });

  it("titles the presets", () => {
    expect(degreePresets.map(presetTitle)).toEqual(["Do, Mi, Sol", "Do, Mi, Sol, Do", "Do, Re, Mi, Fa", "Sol, La, Ti, Do", "Diatonic", "Chromatic"]);
  });

  it("lists each preset's degrees", () => {
    expect(degreesOf("doMiSol")).toEqual([ScaleDegree.one, ScaleDegree.three, ScaleDegree.five]);
    expect(degreesOf("doMiSolDo")).toEqual([ScaleDegree.one, ScaleDegree.three, ScaleDegree.five]);
    expect(notesOf("doMiSolDo")).toEqual([
      { degree: ScaleDegree.one, octave: 0 },
      { degree: ScaleDegree.three, octave: 0 },
      { degree: ScaleDegree.five, octave: 0 },
      { degree: ScaleDegree.one, octave: 1 },
    ]);
    expect(notesOf("diatonic")).toEqual(diatonicDegrees.map((degree) => ({ degree, octave: 0 })));
    expect(degreesOf("doReMiFa")).toEqual([ScaleDegree.one, ScaleDegree.two, ScaleDegree.three, ScaleDegree.four]);
    expect(degreesOf("solLaTiDo")).toEqual([ScaleDegree.one, ScaleDegree.five, ScaleDegree.six, ScaleDegree.seven]);
    expect(degreesOf("diatonic")).toEqual(diatonicDegrees);
    expect(degreesOf("chromatic")).toEqual(allScaleDegrees);
  });
});
