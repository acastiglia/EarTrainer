import { describe, expect, it } from "vitest";
import { defaultRepeatedNotes, isRepeatedNotes, repeatedNotesOptions, repeatedNotesTitle, repeatedNotesWeights } from "../src/core";

describe("RepeatedNotes", () => {
  it("lists Never, Rarely, Sometimes and Any time, defaulting to Sometimes", () => {
    expect(repeatedNotesOptions.map(repeatedNotesTitle)).toEqual(["Never", "Rarely", "Sometimes", "Any time"]);
    expect(defaultRepeatedNotes).toBe("sometimes");
  });

  it("weights a repeat against each other degree", () => {
    expect(repeatedNotesOptions.map(repeatedNotesWeights)).toEqual([
      { repeat: 0, other: 1 },
      { repeat: 1, other: 4 },
      { repeat: 1, other: 2 },
      { repeat: 1, other: 1 },
    ]);
  });

  it("recognises only its own values", () => {
    expect(isRepeatedNotes("anyTime")).toBe(true);
    expect(isRepeatedNotes("always")).toBe(false);
    expect(isRepeatedNotes(undefined)).toBe(false);
  });
});
