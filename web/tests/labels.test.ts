import { describe, expect, it } from "vitest";
import {
  ScaleDegree,
  degreeLabel,
  degreeLabelStyles,
  labelStyleTitle,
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
});
