import { describe, expect, it } from "vitest";
import {
  PracticeSettings,
  builtInNoteSets,
  defaultNoteSet,
  defaultPracticeSettings,
  noteSetOf,
  instrumentTitle,
  instruments,
  parsePracticeSettings,
  questionCountOptions,
} from "../src/core";

describe("PracticeSettings", () => {
  it("has defaults", () => {
    expect(defaultPracticeSettings).toEqual({
      noteSetID: "doMiSol",
      labelStyles: ["solfege"],
      noteDuration: 0.6,
      context: "cadence",
      keyboardRange: "oneOctave",
      dimUnusedKeys: true,
      practiceKey: "random",
      questionCount: 20,
      autoAdvance: false,
      playKeyArpeggio: true,
      instrument: "piano",
      repeatedNotes: "sometimes",
      notesPerQuestion: 1,
      missingNotes: null,
      nameGivenNotes: false,
      weightWeakNotes: false,
    });
  });

  it("round-trips through JSON", () => {
    const settings: PracticeSettings = {
      noteSetID: "chromatic",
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
      repeatedNotes: "anyTime",
      notesPerQuestion: 5,
      missingNotes: 2,
      nameGivenNotes: true,
      weightWeakNotes: true,
    };
    expect(parsePracticeSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });

  it("falls back to the defaults when context and keyboard range are missing", () => {
    const parsed = parsePracticeSettings({ noteSetID: "chromatic", labelStyles: ["noteName"], noteDuration: 0.9 });
    expect(parsed).toEqual({
      noteSetID: "chromatic",
      labelStyles: ["noteName"],
      noteDuration: 0.9,
      context: "cadence",
      keyboardRange: "oneOctave",
      dimUnusedKeys: true,
      practiceKey: "random",
      questionCount: 20,
      autoAdvance: false,
      playKeyArpeggio: true,
      instrument: "piano",
      repeatedNotes: "sometimes",
      notesPerQuestion: 1,
      missingNotes: null,
      nameGivenNotes: false,
      weightWeakNotes: false,
    });
  });

  it("falls back to Sometimes for unknown repeated notes", () => {
    const saved = { noteSetID: "doMiSol", labelStyles: ["solfege"], noteDuration: 0.6 };
    expect(parsePracticeSettings({ ...saved, repeatedNotes: "often" }).repeatedNotes).toBe("sometimes");
    expect(parsePracticeSettings({ ...saved, repeatedNotes: 3 }).repeatedNotes).toBe("sometimes");
    expect(parsePracticeSettings({ ...saved, repeatedNotes: "never" }).repeatedNotes).toBe("never");
  });

  it("keeps an explicitly saved off arpeggio", () => {
    const saved = { noteSetID: "doMiSol", labelStyles: ["solfege"], noteDuration: 0.6, playKeyArpeggio: false };
    expect(parsePracticeSettings(saved).playKeyArpeggio).toBe(false);
  });

  it("reads a legacy preset as its note set", () => {
    for (const { id } of builtInNoteSets) {
      const parsed = parsePracticeSettings({ preset: id, labelStyles: ["number"], noteDuration: 0.5 });
      expect(parsed.noteSetID).toBe(id);
      expect(noteSetOf(parsed).id).toBe(id);
    }
  });

  it("prefers noteSetID over a legacy preset", () => {
    const parsed = parsePracticeSettings({ noteSetID: "diatonic", preset: "chromatic", labelStyles: ["number"], noteDuration: 0.5 });
    expect(parsed.noteSetID).toBe("diatonic");
  });

  it("falls back to Do, Mi, Sol for an unknown note set", () => {
    const parsed = parsePracticeSettings({ noteSetID: "deleted", labelStyles: ["number"], noteDuration: 0.5 });
    expect(noteSetOf(parsed)).toBe(defaultNoteSet);
    expect(defaultNoteSet.id).toBe("doMiSol");
  });

  it("converts a legacy label style into a list", () => {
    const parsed = parsePracticeSettings({ noteSetID: "chromatic", labelStyle: "noteName", noteDuration: 0.9 });
    expect(parsed.labelStyles).toEqual(["noteName"]);
  });

  it("orders and dedupes label styles, and allows none", () => {
    const base = { noteSetID: "diatonic", noteDuration: 0.5 };
    expect(parsePracticeSettings({ ...base, labelStyles: ["noteName", "solfege", "noteName"] }).labelStyles)
      .toEqual(["solfege", "noteName"]);
    expect(parsePracticeSettings({ ...base, labelStyles: [] }).labelStyles).toEqual([]);
  });

  it("falls back to defaults for a missing practice key and question count", () => {
    const parsed = parsePracticeSettings({ noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 });
    expect(parsed.practiceKey).toBe("random");
    expect(parsed.questionCount).toBe(20);
  });

  it("accepts every key and question count option", () => {
    const base = { noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 };
    for (const practiceKey of [0, 11, "random"]) {
      expect(parsePracticeSettings({ ...base, practiceKey }).practiceKey).toBe(practiceKey);
    }
    for (const { value } of questionCountOptions) {
      expect(parsePracticeSettings({ ...base, questionCount: value }).questionCount).toBe(value);
    }
  });

  it("falls back to the piano for settings saved without an instrument", () => {
    const parsed = parsePracticeSettings({ noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 });
    expect(parsed.instrument).toBe("piano");
  });

  it("asks one note per question for settings saved without them", () => {
    const parsed = parsePracticeSettings({ noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 });
    expect(parsed.notesPerQuestion).toBe(1);
  });

  it("ignores a Start on do setting saved before it was removed", () => {
    const parsed = parsePracticeSettings({ noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5, startOnDo: false });
    expect(parsed).not.toHaveProperty("startOnDo");
    expect(parsed.notesPerQuestion).toBe(1);
  });

  it("ignores the Exercise menu's settings from before one exercise type", () => {
    const old = { noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5, exerciseType: "dictation", dictationLength: 4 };
    const parsed = parsePracticeSettings(old);
    expect(parsed.notesPerQuestion).toBe(1);
    expect(parsed).not.toHaveProperty("exerciseType");
    expect(parsed).not.toHaveProperty("dictationLength");
  });

  it("accepts 1 to 6 notes per question", () => {
    const valid = { noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 };
    for (const count of [1, 2, 3, 4, 5, 6]) expect(parsePracticeSettings({ ...valid, notesPerQuestion: count }).notesPerQuestion).toBe(count);
  });

  it("asks every note unless missing notes are set, and rejects a count outside 1 to 6", () => {
    const valid = { noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 };
    expect(parsePracticeSettings(valid).missingNotes).toBeNull();
    expect(parsePracticeSettings({ ...valid, missingNotes: null }).missingNotes).toBeNull();
    expect(parsePracticeSettings({ ...valid, missingNotes: 2 }).missingNotes).toBe(2);
    expect(() => parsePracticeSettings({ ...valid, missingNotes: 0 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, missingNotes: "two" })).toThrow();
  });

  it("shows given notes as ♪ unless set to name them, and rejects a value that isn't a boolean", () => {
    const valid = { noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 };
    expect(parsePracticeSettings(valid).nameGivenNotes).toBe(false);
    expect(parsePracticeSettings({ ...valid, nameGivenNotes: true }).nameGivenNotes).toBe(true);
    expect(() => parsePracticeSettings({ ...valid, nameGivenNotes: "named" })).toThrow();
  });

  it("loads settings saved without Weight weak notes with it off", () => {
    const parsed = parsePracticeSettings({ noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 });
    expect(parsed.weightWeakNotes).toBe(false);
  });

  it("titles the instruments", () => {
    expect(instruments.map(instrumentTitle)).toEqual(["Piano", "Synthesizer"]);
  });

  it("titles the question count options", () => {
    expect(questionCountOptions.map((option) => option.title)).toEqual(["10", "20", "30", "50", "Unlimited"]);
  });

  it("rejects invalid values", () => {
    const valid = { noteSetID: "diatonic", labelStyles: ["number"], noteDuration: 0.5 };
    expect(() => parsePracticeSettings(null)).toThrow();
    expect(() => parsePracticeSettings({ ...valid, noteSetID: 3 })).toThrow();
    expect(() => parsePracticeSettings({ labelStyles: ["number"], noteDuration: 0.5 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, labelStyles: undefined })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, labelStyles: ["nope"] })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, labelStyles: undefined, labelStyle: "nope" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, noteDuration: "0.5" })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, context: "piano" })).toThrow();
    expect(parsePracticeSettings({ ...valid, context: "random" }).context).toBe("random");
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
    expect(() => parsePracticeSettings({ ...valid, notesPerQuestion: 0 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, notesPerQuestion: 7 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, notesPerQuestion: 2.5 })).toThrow();
    expect(() => parsePracticeSettings({ ...valid, weightWeakNotes: "on" })).toThrow();
  });
});
