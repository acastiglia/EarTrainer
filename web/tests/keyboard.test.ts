import { describe, expect, it } from "vitest";
import { isKeyboardRange, keyboardPitches, keyboardRangeTitle, keyboardRanges } from "../src/core";

describe("keyboardPitches", () => {
  it("spans tonic to tonic+12 when both are white keys", () => {
    expect(keyboardPitches("oneOctave", 0)).toEqual({ lowest: 60, highest: 72 });
    expect(keyboardPitches("oneOctave", 2)).toEqual({ lowest: 62, highest: 74 });
    expect(keyboardPitches("oneOctave", 11)).toEqual({ lowest: 71, highest: 83 });
  });

  it("widens by a semitone at each black-key end", () => {
    expect(keyboardPitches("oneOctave", 1)).toEqual({ lowest: 60, highest: 74 });
    expect(keyboardPitches("oneOctave", 6)).toEqual({ lowest: 65, highest: 79 });
    expect(keyboardPitches("oneOctave", 10)).toEqual({ lowest: 69, highest: 83 });
  });

  it("covers every target and resolution for every key", () => {
    for (let key = 0; key < 12; key++) {
      const { lowest, highest } = keyboardPitches("oneOctave", key);
      expect(lowest).toBeLessThanOrEqual(60 + key);
      expect(highest).toBeGreaterThanOrEqual(72 + key);
    }
  });

  it("spans tonic to tonic+24 for two octaves, widened at black-key ends", () => {
    expect(keyboardPitches("twoOctaves", 0)).toEqual({ lowest: 60, highest: 84 });
    expect(keyboardPitches("twoOctaves", 11)).toEqual({ lowest: 71, highest: 95 });
    expect(keyboardPitches("twoOctaves", 1)).toEqual({ lowest: 60, highest: 86 });
    expect(keyboardPitches("twoOctaves", 6)).toEqual({ lowest: 65, highest: 91 });
  });

  it("covers every two-octave target and resolution for every key", () => {
    for (let key = 0; key < 12; key++) {
      const { lowest, highest } = keyboardPitches("twoOctaves", key);
      expect(lowest).toBeLessThanOrEqual(60 + key);
      expect(highest).toBeGreaterThanOrEqual(84 + key);
    }
  });
});

describe("KeyboardRange", () => {
  it("has titles and a guard", () => {
    expect(keyboardRanges.map(keyboardRangeTitle)).toEqual(["One octave", "Two octaves"]);
    expect(isKeyboardRange("oneOctave")).toBe(true);
    expect(isKeyboardRange("three")).toBe(false);
  });
});
