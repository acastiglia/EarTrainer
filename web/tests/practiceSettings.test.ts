import { describe, expect, it } from "vitest";
import {
  PracticeSettings,
  defaultPracticeSettings,
  instrumentTitle,
  instruments,
  parsePracticeSettings,
  questionCountOptions,
} from "../src/core";

describe("PracticeSettings", () => {
  it("has defaults", () => {
    expect(defaultPracticeSettings).toEqual({
      preset: "doMiSol",
      labelStyles: ["solfege"],
      noteDuration: 0.6,
      context: "cadence",
      keyboardRange: "oneOctave",
      dimUnusedKeys: true,
      practiceKey: "random",
      questionCount: 20,
      autoAdvance: false,
      playKeyArpeggio: false,
      instrument: "piano",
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
      practiceKey: 4,
      questionCount: null,
      autoAdvance: true,
      playKeyArpeggio: true,
      instrument: "synth",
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
      practiceKey: "random",
      questionCount: 20,
      autoAdvance: false,
      playKeyArpeggio: false,
      instrument: "piano",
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

  it("falls back to defaults for a missing practice key and question count", () => {
    const parsed = parsePracticeSettings({ preset: "diatonic", labelStyles: ["number"], noteDuration: 0.5 });
    expect(parsed.practiceKey).toBe("random");
    expect(parsed.questionCount).toBe(20);
  });

  it("accepts every key and question count option", () => {
    const base = { preset: "diatonic", labelStyles: ["number"], noteDuration: 0.5 };
    for (const practiceKey of [0, 11, "random"]) {
      expect(parsePracticeSettings({ ...base, practiceKey }).practiceKey).toBe(practiceKey);
    }
    for (const { value } of questionCountOptions) {
      expect(parsePracticeSettings({ ...base, questionCount: value }).questionCount).toBe(value);
    }
  });

  it("falls back to the piano for settings saved without an instrument", () => {
    const parsed = parsePracticeSettings({ preset: "diatonic", labelStyles: ["number"], noteDuration: 0.5 });
    expect(parsed.instrument).toBe("piano");
  });

  it("titles the instruments", () => {
    expect(instruments.map(instrumentTitle)).toEqual(["Piano", "Synthesizer"]);
  });

  it("titles the question count options", () => {
    expect(questionCountOptions.map((option) => option.title)).toEqual(["10", "20", "30", "50", "Unlimited"]);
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
    expect(() => parsePracticeSettings({ ...valid, practiceKey: 12 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, practiceKey: -1 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, practiceKey: 1.5 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, practiceKey: "C" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, questionCount: 15 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, questionCount: "20" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, autoAdvance: 1 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, playKeyArpeggio: "on" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, instrument: "organ" })).toThrow();
  });
});
