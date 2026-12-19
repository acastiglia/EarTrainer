import { describe, expect, it } from "vitest";
import {
  ScaleDegree,
  allKeys,
  allScaleDegrees,
  degreeOf,
  diatonicDegrees,
  keyName,
  noteName,
  pitchOf,
  tonicPitch,
} from "../src/core";

describe("Key", () => {
  it("names all twelve keys", () => {
    expect(allKeys.map(keyName)).toEqual([
      "C major", "D♭ major", "D major", "E♭ major", "E major", "F major",
      "F♯ major", "G major", "A♭ major", "A major", "B♭ major", "B major",
    ]);
  });

  it("places the tonic in the fourth octave", () => {
    expect(allKeys.map(tonicPitch)).toEqual([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71]);
  });

  it("spells chromatic degrees in C major", () => {
    expect(allScaleDegrees.map((degree) => noteName(0, degree))).toEqual([
      "C", "D♭", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B",
    ]);
  });

  it("spells F♯ major with sharps", () => {
    expect(diatonicDegrees.map((degree) => noteName(6, degree))).toEqual([
      "F♯", "G♯", "A♯", "B", "C♯", "D♯", "E♯",
    ]);
  });

  it("spells B♭ major with flats", () => {
    expect(diatonicDegrees.map((degree) => noteName(10, degree))).toEqual([
      "B♭", "C", "D", "E♭", "F", "G", "A",
    ]);
  });

  it("spells the fourth degree by function in F major", () => {
    expect(noteName(5, ScaleDegree.four)).toBe("B♭");
    expect(noteName(5, ScaleDegree.sharpFour)).toBe("B");
  });

  it("uses double accidentals when the function requires them", () => {
    expect(noteName(1, ScaleDegree.flatSix)).toBe("B𝄫");
    expect(noteName(6, ScaleDegree.seven)).toBe("E♯");
    expect(noteName(3, ScaleDegree.flatThree)).toBe("G♭");
    expect(noteName(6, ScaleDegree.sharpFour)).toBe("B♯");
  });

  it("finds the degree of a pitch in any octave", () => {
    for (const shift of [-24, -12, 0, 12, 24]) {
      for (const degree of allScaleDegrees) {
        expect(degreeOf(7, pitchOf(7, degree) + shift)).toBe(degree);
      }
    }
  });

  it("adds the degree's semitones to the tonic", () => {
    expect(pitchOf(9, ScaleDegree.five)).toBe(69 + 7);
  });

  it("finds the degree of pitches below middle C", () => {
    expect(degreeOf(2, 0)).toBe(ScaleDegree.flatSeven);
  });
});
