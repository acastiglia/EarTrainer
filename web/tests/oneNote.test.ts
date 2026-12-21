import { describe, expect, it } from "vitest";
import {
  ScaleDegree,
  arpeggioPromptEvents,
  builtInNoteSet,
  cadenceEvents,
  contextEvents,
  droneEvents,
  droneHold,
  dictation,
  expectedPitches,
  makeNoteSet,
  noteEvent,
  noteEventEnd,
  seededRandomSource,
  shiftedEvent,
} from "../src/core";
import type { DictationParams, Item, KeyContext, NoteSet, PresetNote } from "../src/core";

/** A one-note melody behaves as naming a note did before one exercise type (21 Dec 2026). */
const identify = dictation;

const item = (key: number, degree: ScaleDegree, octave = 0): Item => ({ id: "item", key, given: [], expected: [{ degree, octave }] });
const fifth = item(0, ScaleDegree.five);
const params = (context: KeyContext, tones: NoteSet = builtInNoteSet("diatonic")!): DictationParams => ({
  tones,
  length: 1,
  context,
  cadenceFrequency: "every",
  range: "oneOctave",
});
const prompt = (context: KeyContext, noteDuration: number, withArpeggio = false) =>
  identify.promptEvents(fifth, params(context), { noteDuration, withArpeggio });
const feedback = (context: KeyContext, noteDuration: number, asked = fifth) => identify.feedbackEvents(asked, params(context), noteDuration);
const pitches = (count: number): readonly PresetNote[] =>
  Array.from({ length: count }, (_, index) => ({ degree: index as ScaleDegree, octave: 0 }));

describe("a one-note melody", () => {
  it("has a target and resolution", () => {
    expect(expectedPitches(fifth)).toEqual([67]);
    expect(feedback("cadence", 0.5).flatMap((event) => event.pitches)).toEqual([67, 69, 71, 72]);
  });

  it("accepts the target degree in any octave", () => {
    for (const midi of [55, 67, 79]) expect(identify.grade(fifth, [midi]).correct).toBe(true);
    expect(identify.grade(fifth, [68]).correct).toBe(false);
    expect(identify.grade(fifth, [60]).correct).toBe(false);
  });

  it("grades the answered degree against the expected one", () => {
    expect(identify.grade(item(2, ScaleDegree.three), [65])).toEqual({
      correct: false,
      notes: [{ expected: ScaleDegree.three, answered: ScaleDegree.flatThree, correct: false }],
    });
  });

  it("needs one answer per expected note", () => {
    expect(() => identify.grade(fifth, [])).toThrow();
    expect(() => identify.grade(fifth, [67, 67])).toThrow();
  });

  it("gives each item a unique id", () => {
    const context = { key: 0, random: seededRandomSource(1n), degreeWeights: new Map() };
    expect(identify.generate(params("cadence"), context).id).not.toBe(identify.generate(params("cadence"), context).id);
  });

  it("asks one note of the tones, with nothing given", () => {
    const generated = identify.generate(params("cadence"), { key: 4, random: () => 0.99, degreeWeights: new Map() });
    expect(generated).toMatchObject({ key: 4, given: [], expected: [{ degree: ScaleDegree.seven, octave: 0 }] });
  });

  it("asks only degrees with weight", () => {
    const degreeWeights = new Map(builtInNoteSet("diatonic")!.degrees.map((degree) => [degree, degree === ScaleDegree.four ? 1 : 0]));
    const random = seededRandomSource(3n);
    for (let index = 0; index < 20; index++) {
      expect(identify.generate(params("cadence"), { key: 0, random, degreeWeights }).expected[0].degree).toBe(ScaleDegree.four);
    }
  });

  it("has a single target event for a cadence", () => {
    expect(identify.replayEvents(fifth, params("cadence"), 0.4)).toEqual([noteEvent([67], 0, 1.5 * 0.4)]);
  });

  it("uses the cadence as cadence context", () => {
    expect(contextEvents(0, "cadence", 0.5)).toEqual(cadenceEvents(0, 0.5));
  });

  it("prompts with the cadence, a rest, then the target", () => {
    const events = prompt("cadence", 0.5);
    expect(events).toHaveLength(5);
    expect(events.slice(0, 4)).toEqual(contextEvents(0, "cadence", 0.5));
    expect(events[4]).toEqual(noteEvent([67], 2.5, 0.75));
  });

  it("makes drone context last as long as the cadence", () => {
    expect(contextEvents(0, "drone", 0.5)).toEqual(droneEvents(0, 0, 2));
  });

  it("holds the drone after the target", () => {
    expect(identify.replayEvents(fifth, params("drone"), 0.5)).toEqual([
      noteEvent([67], 0, 0.75),
      ...droneEvents(0, 0, 0.75 + droneHold),
    ]);
  });

  it("starts the drone target after two note durations", () => {
    expect(prompt("drone", 0.5)).toEqual([...droneEvents(0, 0, 1.75 + droneHold), noteEvent([67], 1, 0.75)]);
  });

  it("spaces cadence resolution notes and holds the last", () => {
    const events = feedback("cadence", 0.5);
    expect(events.map((event) => event.start)).toEqual([0, 0.5, 1, 1.5]);
    expect(events.map((event) => event.duration)).toEqual([0.5, 0.5, 0.5, 1]);
    expect(events.flatMap((event) => event.pitches)).toEqual([67, 69, 71, 72]);
  });

  it("sustains the drone until the last resolution note ends", () => {
    const events = feedback("drone", 0.5);
    expect(events.slice(0, 4)).toEqual(feedback("cadence", 0.5));
    expect(events.slice(4)).toEqual(droneEvents(0, 0, 2.5));
  });

  it("resolves the tonic with a single held note", () => {
    expect(feedback("cadence", 0.6, item(3, ScaleDegree.one))).toEqual([noteEvent([63], 0, 1.2)]);
  });

  it("plays cadence, arpeggio, cadence, then target with the arpeggio", () => {
    const events = prompt("cadence", 0.5, true);
    const cadence = cadenceEvents(0, 0.5);
    expect(events).toHaveLength(13);
    expect(events.slice(0, 4)).toEqual(cadence);
    expect(events.slice(4, 8).map((event) => event.pitches)).toEqual([[60], [64], [67], [72]]);
    expect(events[4]!.start).toBeCloseTo(2.5, 9);
    expect(events.slice(4, 8)).toEqual(arpeggioPromptEvents(0, "cadence", 0.5));
    expect(events.slice(8, 12)).toEqual(cadence.map((event) => shiftedEvent(event, 5.5)));
    expect(events[12]).toEqual(noteEvent([67], 8, 0.75));
    expect(prompt("cadence", 0.5)).toHaveLength(5);
  });

  it("keeps the drone under the arpeggio, then two notes of drone before the target", () => {
    const events = prompt("drone", 0.5, true);
    const target = events.at(-1)!;
    expect(events).toHaveLength(6);
    expect(events[0]!.isSustained).toBe(true);
    expect(events[1]!.start).toBeCloseTo(1, 9);
    expect(events.slice(1, 5)).toEqual(arpeggioPromptEvents(0, "drone", 0.5));
    expect(target.start).toBeCloseTo(5, 9);
    expect(noteEventEnd(events[0]!)).toBeCloseTo(noteEventEnd(target) + droneHold, 9);
  });

  it("has an identity without shapes or a start note", () => {
    expect(identify.identity(params("cadence", builtInNoteSet("doMiSol")!))).toBe("dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave");
    expect(identify.identity({ ...params("drone", builtInNoteSet("doMiSolDo")!), range: "twoOctaves" })).toBe(
      "dictation|0.0,4.0,7.0,0.1|len1|drone|every|twoOctaves",
    );
    const withMelodyParams = { ...params("cadence", builtInNoteSet("doMiSol")!), shapes: ["run"] as const, startOn: "do" as const };
    expect(identify.identity(withMelodyParams)).toBe(identify.identity(params("cadence", builtInNoteSet("doMiSol")!)));
  });

  it("is asked with one instruction", () => {
    expect(identify.instruction(params("cadence"))).toBe("Play the note");
  });

  it("asks for the tones' degrees", () => {
    expect(identify.degrees(params("cadence", builtInNoteSet("doMiSolDo")!))).toEqual([ScaleDegree.one, ScaleDegree.three, ScaleDegree.five]);
  });

  it.each([
    [2, "cadence", 1],
    [5, "cadence", 1],
    [6, "cadence", 2],
    [9, "cadence", 2],
    [10, "cadence", 3],
    [12, "cadence", 3],
    [3, "drone", 2],
    [12, "drone", 4],
  ] as const)("starts %i notes with a %s at difficulty %i", (count, context, difficulty) => {
    expect(identify.defaultDifficulty(params(context, makeNoteSet("set", "Set", pitches(count))!))).toBe(difficulty);
  });

  it("counts notes, not degrees, toward difficulty", () => {
    const fiveDegreesSixNotes = makeNoteSet("set", "Set", [...pitches(5), { degree: ScaleDegree.one, octave: 1 }])!;
    expect(identify.defaultDifficulty(params("cadence", fiveDegreesSixNotes))).toBe(2);
  });
});
