import { describe, expect, it } from "vitest";
import {
  ScaleDegree,
  builtInNoteSet,
  contextEvents,
  dictation,
  dictationDifficulty,
  droneEvents,
  droneHold,
  expectedPitches,
  makeNoteSet,
  melodyShapes,
  noteEvent,
  seededRandomSource,
} from "../src/core";
import type { DictationParams, Item, KeyContext, MelodyShape, NoteSet, PresetNote } from "../src/core";

const { one, two, three, four, five, six } = ScaleDegree;

const note = (degree: number, octave = 0): PresetNote => ({ degree: degree as ScaleDegree, octave });
const doSol = makeNoteSet("doSol", "Do, Sol", [note(one), note(five)])!;
const doMiSol = builtInNoteSet("doMiSol")!;
const doMiSolDo = builtInNoteSet("doMiSolDo")!;
const pentatonic = makeNoteSet("pentatonic", "Pentatonic", [one, two, three, five, six].map((degree) => note(degree)))!;
const diatonic = builtInNoteSet("diatonic")!;
const chromatic = builtInNoteSet("chromatic")!;
const miSol = makeNoteSet("miSol", "Mi, Sol", [note(three), note(five)])!;
const sets = [doSol, doMiSol, doMiSolDo, pentatonic, diatonic, chromatic];

const params = (tones: NoteSet, changes: Partial<DictationParams> = {}): DictationParams => ({
  tones,
  length: 3,
  shapes: melodyShapes,
  startOn: "any",
  context: "cadence",
  cadenceFrequency: "every",
  range: "oneOctave",
  ...changes,
});

const generate = (parameters: DictationParams, seed = 1n, degreeWeights: ReadonlyMap<ScaleDegree, number> = new Map()): Item =>
  dictation.generate(parameters, { key: 0, random: seededRandomSource(seed), degreeWeights });

const melody = (item: Item): [number, number][] => item.expected.map(({ degree, octave }) => [degree, octave]);

const only = (shape: MelodyShape, tones: NoteSet, length: number, changes: Partial<DictationParams> = {}) =>
  melody(generate(params(tones, { shapes: [shape], length, startOn: "do", ...changes })));

const itemOf = (...notes: PresetNote[]): Item => ({ id: "item", key: 0, given: [], expected: notes });
const sampleMelody = itemOf(note(one), note(three), note(five));

describe("dictation melodies", () => {
  it("only uses the notes of the set, at the requested length", () => {
    for (const tones of sets) {
      const allowed = new Set(tones.notes.map(({ degree, octave }) => `${degree}.${octave}`));
      for (const length of [2, 3, 4, 5, 6]) {
        for (const startOn of ["do", "any"] as const) {
          for (let seed = 0n; seed < 25n; seed++) {
            const item = generate(params(tones, { length, startOn }), seed);
            expect(item.expected).toHaveLength(length);
            for (const { degree, octave } of item.expected) expect(allowed.has(`${degree}.${octave}`)).toBe(true);
          }
        }
      }
    }
  });

  it("makes valid melodies of every single shape on every set, even where the shape can't fit", () => {
    for (const tones of [...sets, miSol]) {
      const allowed = new Set(tones.notes.map(({ degree, octave }) => `${degree}.${octave}`));
      for (const shape of melodyShapes) {
        for (const length of [2, 4, 6]) {
          for (let seed = 0n; seed < 10n; seed++) {
            const item = generate(params(tones, { shapes: [shape], length }), seed);
            expect(item.expected).toHaveLength(length);
            expect(item.expected.every(({ degree, octave }) => allowed.has(`${degree}.${octave}`))).toBe(true);
          }
        }
      }
    }
  });

  it("makes a run when no shape is allowed", () => {
    expect(only("run", doMiSol, 3)).toEqual(melody(generate(params(doMiSol, { shapes: [], length: 3, startOn: "do" }))));
  });

  it("starts on the lowest do when asked to", () => {
    for (const tones of sets) {
      for (let seed = 0n; seed < 25n; seed++) {
        expect(generate(params(tones, { startOn: "do", length: 4 }), seed).expected[0]).toEqual(note(one));
      }
    }
  });

  it("starts anywhere in a set without do, and elsewhere than do when allowed", () => {
    const starts = new Set<number>();
    for (let seed = 0n; seed < 40n; seed++) {
      starts.add(generate(params(miSol, { startOn: "do" }), seed).expected[0].degree);
      starts.add(generate(params(doMiSol, { startOn: "any" }), seed).expected[0].degree);
    }
    expect([...starts].sort()).toEqual([one, three, five]);
  });

  it("makes a run in steps of the set's tones, up from the lowest do", () => {
    expect(only("run", doMiSolDo, 4)).toEqual([[one, 0], [three, 0], [five, 0], [one, 1]]);
  });

  it("runs down from the top of the set", () => {
    const item = generate(params(doMiSolDo, { shapes: ["run"], length: 3 }), 1n, new Map([[one, 0], [three, 0], [five, 0]]));
    expect(melody(item)).toEqual([[one, 1], [five, 0], [three, 0]]);
  });

  it("turns back at the edge of the set", () => {
    expect(only("run", doSol, 4)).toEqual([[one, 0], [five, 0], [one, 0], [five, 0]]);
  });

  it("makes an arch up and back down", () => {
    expect(only("arch", doMiSolDo, 4)).toEqual([[one, 0], [three, 0], [five, 0], [three, 0]]);
    expect(only("arch", pentatonic, 5, { startOn: "any" }).length).toBe(5);
  });

  it("makes a neighbour tone and back", () => {
    expect(only("neighbour", pentatonic, 3)).toEqual([[one, 0], [two, 0], [one, 0]]);
  });

  it("leaps over a tone, then steps back", () => {
    expect(only("leapAndReturn", doMiSol, 3)).toEqual([[one, 0], [five, 0], [three, 0]]);
    expect(only("leapAndReturn", pentatonic, 2).length).toBe(2);
  });

  it("outlines the I chord from the tones of the set", () => {
    expect(only("chordOutline", pentatonic, 3)).toEqual([[one, 0], [three, 0], [five, 0]]);
    expect(only("chordOutline", diatonic, 4)).toEqual([[one, 0], [three, 0], [five, 0], [three, 0]]);
    const outlines = new Set<number>();
    for (let seed = 0n; seed < 30n; seed++) {
      for (const { degree } of generate(params(diatonic, { shapes: ["chordOutline"], length: 3 }), seed).expected) outlines.add(degree);
    }
    expect([...outlines].sort((a, b) => a - b)).toEqual([one, three, five]);
  });

  it("skips the chord outline when the set has fewer than two chord tones", () => {
    const reFaLa = makeNoteSet("reFaLa", "Re, Fa, La", [note(two), note(four), note(six)])!;
    const reMiFa = makeNoteSet("reMiFa", "Re, Mi, Fa", [note(two), note(three), note(four)])!;
    for (const tones of [reFaLa, reMiFa]) {
      const allowed = new Set(tones.degrees);
      for (let seed = 0n; seed < 10n; seed++) {
        expect(generate(params(tones, { shapes: ["chordOutline"] }), seed).expected.every(({ degree }) => allowed.has(degree))).toBe(true);
      }
    }
  });

  it("falls back to a run when the one shape allowed doesn't fit", () => {
    expect(only("leapAndReturn", doSol, 3)).toEqual([[one, 0], [five, 0], [one, 0]]);
  });

  it("weights the first note by the degree weights", () => {
    const degreeWeights = new Map<ScaleDegree, number>([[one, 0]]);
    for (let seed = 0n; seed < 20n; seed++) {
      expect(generate(params(doMiSol, { startOn: "any" }), seed, degreeWeights).expected[0].degree).not.toBe(one);
    }
  });

  it("is the same for the same random source and different between items", () => {
    expect(melody(generate(params(diatonic, { length: 5 }), 9n))).toEqual(melody(generate(params(diatonic, { length: 5 }), 9n)));
    expect(generate(params(diatonic), 9n).id).not.toBe(generate(params(diatonic), 9n).id);
    const melodies = new Set<string>();
    for (let seed = 0n; seed < 30n; seed++) melodies.add(JSON.stringify(melody(generate(params(diatonic, { length: 5 }), seed))));
    expect(melodies.size).toBeGreaterThan(5);
  });

  it("gives the item its key and nothing given", () => {
    const item = dictation.generate(params(doMiSol), { key: 7, random: seededRandomSource(1n), degreeWeights: new Map() });
    expect(item).toMatchObject({ key: 7, given: [] });
  });
});

describe("dictation exercise", () => {
  it("names the length in its instruction", () => {
    expect(dictation.instruction(params(doMiSol, { length: 4 }))).toBe("Play the 4 notes");
    expect(dictation.instruction(params(doMiSol, { length: 1 }))).toBe("Play the note");
  });

  it("identifies the notes, length, start, context, cadence and range", () => {
    expect(dictation.identity(params(doMiSol, { length: 3, startOn: "do" }))).toBe("dictation|0.0,4.0,7.0|len3|startDo|cadence|every|oneOctave");
    expect(dictation.identity(params(doMiSolDo, { length: 5, context: "drone" as KeyContext }))).toBe(
      "dictation|0.0,4.0,7.0,0.1|len5|startAny|drone|every|oneOctave",
    );
  });

  it("names the shapes in the identity only when they aren't all allowed", () => {
    expect(dictation.identity(params(doMiSol, { shapes: ["chordOutline", "run"] }))).toBe(
      "dictation|0.0,4.0,7.0|len3|startAny|cadence|every|oneOctave|run+chordOutline",
    );
    expect(dictation.identity(params(doMiSol, { shapes: [...melodyShapes].reverse() }))).toBe(dictation.identity(params(doMiSol)));
  });

  it("gives the same identity to sets with the same notes", () => {
    const copy = makeNoteSet("copy", "Copy", doMiSol.notes)!;
    expect(dictation.identity(params(copy))).toBe(dictation.identity(params(doMiSol)));
  });

  it.each([
    [1, 2, "cadence", 1],
    [1, 5, "cadence", 1],
    [1, 6, "cadence", 2],
    [1, 10, "cadence", 3],
    [1, 3, "drone", 2],
    [1, 12, "drone", 4],
    [2, 3, "cadence", 2],
    [3, 4, "cadence", 3],
    [3, 5, "cadence", 3],
    [3, 6, "cadence", 4],
    [2, 3, "drone", 3],
    [4, 6, "cadence", 5],
    [3, 12, "drone", 5],
    [6, 3, "cadence", 5],
  ] as const)("starts %i notes from a set of %i with a %s at difficulty %i", (length, noteCount, context, difficulty) => {
    expect(dictationDifficulty(length, noteCount, context)).toBe(difficulty);
  });

  it("starts at the length in difficulty, plus one at 6 and at 10 notes in the set and one over a drone, up to five", () => {
    expect(dictation.defaultDifficulty(params(diatonic, { length: 4 }))).toBe(5);
    expect(dictation.defaultDifficulty(params(pentatonic, { length: 3 }))).toBe(3);
    expect(dictation.defaultDifficulty(params(doMiSol, { length: 2, context: "drone" }))).toBe(3);
    expect(dictation.defaultDifficulty(params(doMiSol, { length: 2 }))).toBe(2);
  });

  it("asks for the degrees of the set", () => {
    expect(dictation.degrees(params(pentatonic))).toEqual(pentatonic.degrees);
  });

  it("grades each note by degree in any octave, right only if every note is", () => {
    expect(dictation.grade(sampleMelody, [60, 76, 55])).toEqual({
      correct: true,
      notes: [
        { expected: one, answered: one, correct: true },
        { expected: three, answered: three, correct: true },
        { expected: five, answered: five, correct: true },
      ],
    });
  });

  it("is wrong when one note is wrong, and marks which", () => {
    const result = dictation.grade(sampleMelody, [60, 65, 67]);
    expect(result.correct).toBe(false);
    expect(result.notes.map(({ correct }) => correct)).toEqual([true, false, true]);
    expect(result.notes[1]).toEqual({ expected: three, answered: four, correct: false });
  });

  it("needs one answer per expected note", () => {
    expect(() => dictation.grade(sampleMelody, [60, 64])).toThrow();
    expect(() => dictation.grade(sampleMelody, [60, 64, 67, 72])).toThrow();
  });
});

describe("dictation playback", () => {
  const melodyItem = itemOf(note(one), note(three), note(five, 0), note(one, 1));
  const melodyEvents = (noteDuration: number) => [
    noteEvent([60], 0, noteDuration),
    noteEvent([64], noteDuration, noteDuration),
    noteEvent([67], 2 * noteDuration, noteDuration),
    noteEvent([72], 3 * noteDuration, 1.5 * noteDuration),
  ];

  it("plays one note per note duration, holding the last for one and a half", () => {
    expect(dictation.replayEvents(melodyItem, params(doMiSolDo), 0.5)).toEqual(melodyEvents(0.5));
    expect(expectedPitches(melodyItem)).toEqual([60, 64, 67, 72]);
  });

  it("prompts with the cadence, a rest, then the melody", () => {
    const events = dictation.promptEvents(melodyItem, params(doMiSolDo), { noteDuration: 0.5, withArpeggio: false });
    const cadence = contextEvents(0, "cadence", 0.5);
    expect(events.slice(0, cadence.length)).toEqual(cadence);
    expect(events.slice(cadence.length).map(({ pitches, duration }) => [pitches, duration])).toEqual(
      melodyEvents(0.5).map(({ pitches, duration }) => [pitches, duration]),
    );
    const starts = events.slice(cadence.length).map(({ start }) => start);
    expect(starts[1] - starts[0]).toBeCloseTo(0.5, 9);
    expect(starts[0]).toBeCloseTo(2.5, 9);
  });

  it("plays the key's arpeggio before the melody on a new key", () => {
    const withArpeggio = dictation.promptEvents(melodyItem, params(doMiSolDo), { noteDuration: 0.5, withArpeggio: true });
    const without = dictation.promptEvents(melodyItem, params(doMiSolDo), { noteDuration: 0.5, withArpeggio: false });
    expect(withArpeggio.length).toBeGreaterThan(without.length);
  });

  it("holds the drone after the melody", () => {
    const drone = params(doMiSolDo, { context: "drone" });
    expect(dictation.replayEvents(melodyItem, drone, 0.5)).toEqual([
      ...melodyEvents(0.5),
      ...droneEvents(0, 0, 3 * 0.5 + 0.75 + droneHold),
    ]);
  });

  it("prompts with a drone, then the melody after two note durations, holding the drone after it", () => {
    const events = dictation.promptEvents(melodyItem, params(doMiSolDo, { context: "drone" }), { noteDuration: 0.5, withArpeggio: false });
    const shifted = melodyEvents(0.5).map((event) => ({ ...event, start: event.start + 1 }));
    expect(events).toEqual([...droneEvents(0, 0, 1 + 3 * 0.5 + 0.75 + droneHold), ...shifted]);
  });

  it("keeps the drone under the arpeggio before a melody on a new key", () => {
    const events = dictation.promptEvents(melodyItem, params(doMiSolDo, { context: "drone" }), { noteDuration: 0.5, withArpeggio: true });
    expect(events[0].isSustained).toBe(true);
    expect(events.slice(-4).map(({ pitches }) => pitches)).toEqual([[60], [64], [67], [72]]);
    expect(events.slice(-4)[0].start).toBeCloseTo(5, 9);
  });

  it("plays the correct melody back as feedback, over a drone until it ends", () => {
    expect(dictation.feedbackEvents(melodyItem, params(doMiSolDo), 0.5)).toEqual(melodyEvents(0.5));
    expect(dictation.feedbackEvents(melodyItem, params(doMiSolDo, { context: "drone" }), 0.5)).toEqual([
      ...melodyEvents(0.5),
      ...droneEvents(0, 0, 3 * 0.5 + 0.75),
    ]);
  });
});
