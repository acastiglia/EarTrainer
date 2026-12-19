import { describe, expect, it } from "vitest";
import { allScaleDegrees, degreeNumber, diatonicDegrees, isDiatonic, solfege } from "../src/core";

describe("ScaleDegree", () => {
  it("has solfege labels", () => {
    expect(allScaleDegrees.map(solfege)).toEqual([
      "do", "ra", "re", "me", "mi", "fa", "fi", "sol", "le", "la", "te", "ti",
    ]);
  });

  it("has number labels", () => {
    expect(allScaleDegrees.map(degreeNumber)).toEqual([
      "1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7",
    ]);
  });

  it("covers one octave of semitones", () => {
    expect(allScaleDegrees).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("knows the diatonic degrees", () => {
    expect(diatonicDegrees).toEqual([0, 2, 4, 5, 7, 9, 11]);
    expect(allScaleDegrees.filter(isDiatonic)).toEqual(diatonicDegrees);
  });
});
