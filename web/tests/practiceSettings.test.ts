import { describe, expect, it } from "vitest";
import { PracticeSettings, defaultPracticeSettings, parsePracticeSettings } from "../src/core";

describe("PracticeSettings", () => {
  it("has defaults", () => {
    expect(defaultPracticeSettings).toEqual({
      preset: "doMiSol",
      labelStyles: ["solfege"],
      noteDuration: 0.6,
      context: "cadence",
      keyboardRange: "oneOctave",
      dimUnusedKeys: true,
    });
  });

  it("round-trips through JSON", () => {
    const settings: PracticeSettings = {
      preset: "chromatic",
      labelStyles: ["number", "noteName"],
      noteDuration: 0.9,
      context: "drone",
      keyboardRange: "twoOctaves",
      dimUnusedKeys: false,
    };
    expect(parsePracticeSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it("falls back to the defaults when context and keyboard range are missing", () => {
    const parsed = parsePracticeSettings({ preset: "chromatic", labelStyles: ["noteName"], noteDuration: 0.9 });
    expect(parsed).toEqual({
      preset: "chromatic",
      labelStyles: ["noteName"],
      noteDuration: 0.9,
      context: "cadence",
      keyboardRange: "oneOctave",
      dimUnusedKeys: true,
    });
  });

  it("converts a legacy label style into a list", () => {
    const parsed = parsePracticeSettings({ preset: "chromatic", labelStyle: "noteName", noteDuration: 0.9 });
    expect(parsed.labelStyles).toEqual(["noteName"]);
  });

  it("orders and dedupes label styles, and allows none", () => {
    const base = { preset: "diatonic", noteDuration: 0.5 };
    expect(parsePracticeSettings({ ...base, labelStyles: ["noteName", "solfege", "noteName"] }).labelStyles)
      .toEqual(["solfege", "noteName"]);
    expect(parsePracticeSettings({ ...base, labelStyles: [] }).labelStyles).toEqual([]);
  });

  it("rejects invalid values", () => {
    const valid = { preset: "diatonic", labelStyles: ["number"], noteDuration: 0.5 };
    expect(() => parsePracticeSettings(null)).toThrow();
    expect(() => parsePracticeSettings({ ...valid, preset: "nope" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, labelStyles: undefined })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, labelStyles: ["nope"] })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, labelStyles: undefined, labelStyle: "nope" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, noteDuration: "0.5" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, context: "piano" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, keyboardRange: "three" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, dimUnusedKeys: "yes" })).toThrow();
  });
});
