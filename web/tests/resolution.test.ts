import { describe, expect, it } from "vitest";
import {
  ScaleDegree as D,
  ScaleDegree,
  allKeys,
  allScaleDegrees,
  degreeOf,
  keyName,
  keyboardContains,
  pitchOf,
  resolutionPath,
  resolutionPitches,
  tonicPitch,
} from "../src/core";

describe("Resolution", () => {
  it("walks each degree stepwise to the tonic", () => {
    const expected: Record<ScaleDegree, ScaleDegree[]> = {
      [D.one]: [D.one],
      [D.two]: [D.two, D.one],
      [D.three]: [D.three, D.two, D.one],
      [D.four]: [D.four, D.three, D.two, D.one],
      [D.five]: [D.five, D.six, D.seven, D.one],
      [D.six]: [D.six, D.seven, D.one],
      [D.seven]: [D.seven, D.one],
      [D.flatTwo]: [D.flatTwo, D.one],
      [D.flatThree]: [D.flatThree, D.two, D.one],
      [D.sharpFour]: [D.sharpFour, D.five, D.six, D.seven, D.one],
      [D.flatSix]: [D.flatSix, D.six, D.seven, D.one],
      [D.flatSeven]: [D.flatSeven, D.seven, D.one],
    };
    for (const degree of allScaleDegrees) expect(resolutionPath(degree)).toEqual(expected[degree]);
  });

  it("resolves downward for low degrees", () => {
    expect(resolutionPitches(64, 0)).toEqual([64, 62, 60]);
  });

  it("ends an octave above the starting tonic when resolving upward", () => {
    expect(resolutionPitches(67, 0)).toEqual([67, 69, 71, 72]);
  });

  it("resolves chromatic degrees", () => {
    expect(resolutionPitches(66, 0)).toEqual([66, 67, 69, 71, 72]);
    expect(resolutionPitches(63, 0)).toEqual([63, 62, 60]);
  });

  it("stays on the keyboard and ends on the tonic in every key", () => {
    for (const key of allKeys) {
      for (const degree of allScaleDegrees) {
        const pitches = resolutionPitches(pitchOf(key, degree), key);
        const context = `${keyName(key)} ${degree}`;
        expect(pitches.every(keyboardContains), context).toBe(true);
        expect([tonicPitch(key), tonicPitch(key) + 12], context).toContain(pitches[pitches.length - 1]);
        expect(pitches.map((pitch) => degreeOf(key, pitch)), context).toEqual(resolutionPath(degree));
      }
    }
  });
});
