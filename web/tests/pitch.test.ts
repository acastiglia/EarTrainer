import { describe, expect, it } from "vitest";
import { a4, frequency, middleC, pitchName } from "../src/core";

describe("Pitch", () => {
  it("names pitches with sharps and octaves", () => {
    expect(pitchName(middleC)).toBe("C4");
    expect(pitchName(66)).toBe("F♯4");
    expect(pitchName(47)).toBe("B2");
    expect(pitchName(0)).toBe("C-1");
  });

  it("computes equal-tempered frequency", () => {
    expect(frequency(a4)).toBeCloseTo(440, 9);
    expect(frequency(81)).toBeCloseTo(880, 9);
    expect(frequency(middleC)).toBeCloseTo(261.6256, 4);
    expect(frequency(a4, 442)).toBeCloseTo(442, 9);
  });
});
