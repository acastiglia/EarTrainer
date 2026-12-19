import { describe, expect, it } from "vitest";
import { PracticeSettings, defaultPracticeSettings, parsePracticeSettings } from "../src/core";

describe("PracticeSettings", () => {
  it("has defaults", () => {
    expect(defaultPracticeSettings).toEqual({
      preset: "doMiSol",
      labelStyle: "solfege",
      noteDuration: 0.6,
      context: "cadence",
    });
  });

  it("round-trips through JSON", () => {
    const settings: PracticeSettings = {
      preset: "chromatic",
      labelStyle: "noteName",
      noteDuration: 0.9,
      context: "drone",
    };
    expect(parsePracticeSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it("falls back to the default context when it is missing", () => {
    const parsed = parsePracticeSettings({ preset: "chromatic", labelStyle: "noteName", noteDuration: 0.9 });
    expect(parsed).toEqual({ preset: "chromatic", labelStyle: "noteName", noteDuration: 0.9, context: "cadence" });
  });

  it("rejects invalid values", () => {
    const valid = { preset: "diatonic", labelStyle: "number", noteDuration: 0.5 };
    expect(() => parsePracticeSettings(null)).toThrow();
    expect(() => parsePracticeSettings({ ...valid, preset: "nope" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, labelStyle: undefined })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, noteDuration: "0.5" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, context: "piano" })).toThrow();
  });
});
