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
  context: "cadence",
  cadenceFrequency: "every",
  range: "oneOctave",
  ...changes,
});

const generate = (parameters: DictationParams, seed = 1n, degreeWeights: ReadonlyMap<ScaleDegree, number> = new Map()): Item =>
  dictation.generate(parameters, { key: 0, random: seededRandomSource(seed), degreeWeights });

const melody = (item: Item): [number, number][] => item.expected.map(({ degree, octave }) => [degree, octave]);

const names = (item: Item): string => melody(item).map(([degree, octave]) => `${degree}.${octave}`).join(" ");

const melodiesOf = (shape: MelodyShape, tones: NoteSet, length: number, seedCount = 300n): Set<string> => {
  const melodies = new Set<string>();
  for (let seed = 0n; seed < seedCount; seed++) melodies.add(names(generate(params(tones, { shapes: [shape], length }), seed)));
  return melodies;
};

const positionsOf = (tones: NoteSet, melodyNames: string): number[] =>
  melodyNames.split(" ").map((name) => tones.notes.findIndex(({ degree, octave }) => `${degree}.${octave}` === name));

const stepsOf = (tones: NoteSet, melodyNames: string): number[] => {
  const positions = positionsOf(tones, melodyNames);
  return positions.slice(1).map((position, index) => position - positions[index]);
};

const share = (draws: string[], includes: (melodyNames: string) => boolean): number => draws.filter(includes).length / draws.length;

const itemOf = (...notes: PresetNote[]): Item => ({ id: "item", key: 0, given: [], expected: notes });
const sampleMelody = itemOf(note(one), note(three), note(five));

describe("dictation melodies", () => {
  it("only uses the notes of the set, at the requested length", () => {
    for (const tones of sets) {
      const allowed = new Set(tones.notes.map(({ degree, octave }) => `${degree}.${octave}`));
      for (const length of [2, 3, 4, 5, 6]) {
        for (let seed = 0n; seed < 25n; seed++) {
          const item = generate(params(tones, { length }), seed);
          expect(item.expected).toHaveLength(length);
          for (const { degree, octave } of item.expected) expect(allowed.has(`${degree}.${octave}`)).toBe(true);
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
    expect(melodiesOf("run", doMiSol, 3)).toEqual(
      new Set(Array.from({ length: 300 }, (_, seed) => names(generate(params(doMiSol, { shapes: [], length: 3 }), BigInt(seed))))),
    );
  });

  it("starts on any note of the set", () => {
    const starts = new Set<number>();
    for (let seed = 0n; seed < 40n; seed++) {
      starts.add(generate(params(miSol), seed).expected[0].degree);
      starts.add(generate(params(doMiSol), seed).expected[0].degree);
    }
    expect([...starts].sort()).toEqual([one, three, five]);
  });

  it("makes a run in steps of the set's tones, up and down", () => {
    const runs = melodiesOf("run", doMiSolDo, 4);
    for (const run of runs) expect(stepsOf(doMiSolDo, run).every((step) => Math.abs(step) === 1)).toBe(true);
    expect(runs).toContain("0.0 4.0 7.0 0.1");
    expect(runs).toContain("0.1 7.0 4.0 0.0");
  });

  it("runs down from the top of the set", () => {
    const item = generate(params(doMiSolDo, { shapes: ["run"], length: 3 }), 1n, new Map([[one, 0], [three, 0], [five, 0]]));
    expect(melody(item)).toEqual([[one, 1], [five, 0], [three, 0]]);
  });

  it("turns back at the edge of the set", () => {
    expect(melodiesOf("run", doSol, 4)).toEqual(new Set(["0.0 7.0 0.0 7.0", "7.0 0.0 7.0 0.0"]));
  });

  it("makes an arch up and back down", () => {
    const arches = melodiesOf("arch", doMiSolDo, 4);
    expect(arches).toContain("0.0 4.0 7.0 4.0");
    for (const arch of arches) {
      const steps = stepsOf(doMiSolDo, arch);
      expect(steps.every((step) => Math.abs(step) === 1)).toBe(true);
      expect(steps[0]).toBe(1);
    }
    for (const arch of melodiesOf("arch", pentatonic, 5)) expect(arch.split(" ")).toHaveLength(5);
  });

  it("makes a neighbour tone and back", () => {
    const neighbours = melodiesOf("neighbour", pentatonic, 3);
    expect(neighbours).toContain("0.0 2.0 0.0");
    for (const neighbour of neighbours) {
      const [first, second, third] = positionsOf(pentatonic, neighbour);
      expect(Math.abs(second - first)).toBe(1);
      expect(third).toBe(first);
    }
  });

  it("leaps over a tone, then steps back", () => {
    expect(melodiesOf("leapAndReturn", doMiSol, 3)).toEqual(new Set(["0.0 7.0 4.0", "7.0 0.0 4.0"]));
    for (const melodyNames of melodiesOf("leapAndReturn", pentatonic, 4)) {
      const [leap, ...returning] = stepsOf(pentatonic, melodyNames);
      expect(Math.abs(leap)).toBeGreaterThanOrEqual(2);
      expect(returning).toEqual([-Math.sign(leap), -Math.sign(leap)]);
    }
  });

  it("outlines the I chord from the tones of the set", () => {
    const chordNames = new Set(["0.0", "4.0", "7.0"]);
    for (const tones of [pentatonic, diatonic]) {
      const outlines = melodiesOf("chordOutline", tones, 4);
      expect(outlines).toContain("0.0 4.0 7.0 4.0");
      for (const outline of outlines) {
        const names = outline.split(" ");
        expect(names.every((name) => chordNames.has(name))).toBe(true);
        const chordPositions = names.map((name) => ["0.0", "4.0", "7.0"].indexOf(name));
        expect(chordPositions.slice(1).every((position, index) => Math.abs(position - chordPositions[index]) === 1)).toBe(true);
      }
    }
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
    expect(melodiesOf("leapAndReturn", doSol, 3)).toEqual(new Set(["0.0 7.0 0.0", "7.0 0.0 7.0"]));
  });

  it("makes every ordered pair of different notes from do, mi and sol equally likely, never repeating a note", () => {
    const draws = Array.from({ length: 3000 }, (_, seed) => names(generate(params(doMiSol, { length: 2 }), BigInt(seed))));
    const counts = new Map<string, number>();
    for (const draw of draws) counts.set(draw, (counts.get(draw) ?? 0) + 1);
    expect(counts.size).toBe(6);
    for (const [draw, count] of counts) {
      const [first, second] = draw.split(" ");
      expect(first).not.toBe(second);
      expect(count / draws.length).toBeGreaterThan(0.1);
      expect(count / draws.length).toBeLessThan(0.23);
    }
  });

  it("chooses melodies containing a weighted degree more often", () => {
    const draws = (degreeWeights: ReadonlyMap<ScaleDegree, number>) =>
      Array.from({ length: 600 }, (_, seed) => names(generate(params(doMiSol, { length: 2 }), BigInt(seed), degreeWeights)));
    const hasSol = (melodyNames: string) => melodyNames.includes("7.0");
    expect(share(draws(new Map()), hasSol)).toBeLessThan(0.75);
    expect(share(draws(new Map([[five, 4]])), hasSol)).toBeGreaterThan(0.75);
  });

  it("chooses melodies containing a degree weighted zero less often", () => {
    const draws = Array.from({ length: 200 }, (_, seed) => names(generate(params(doMiSol, { length: 2 }), BigInt(seed), new Map([[one, 0]]))));
    expect(share(draws, (melodyNames) => melodyNames.includes("0.0"))).toBeLessThan(0.6);
  });

  /** Each degree's share of the notes of `count` melodies, from seeds 0 on. */
  function degreeShares(parameters: DictationParams, count: number, repeat?: { previous: ScaleDegree | undefined; weight: number }) {
    const counts = new Map<number, number>();
    let notes = 0;
    for (let seed = 0; seed < count; seed++) {
      const item = dictation.generate(parameters, { key: 0, random: seededRandomSource(BigInt(seed)), degreeWeights: new Map(), ...(repeat ? { repeat } : {}) });
      for (const { degree } of item.expected) counts.set(degree, (counts.get(degree) ?? 0) + 1);
      notes += item.expected.length;
    }
    return new Map([...counts].map(([degree, total]) => [degree, total / notes]));
  }

  it("asks each degree as often as the others, though do is in two octaves", () => {
    for (const length of [2, 3]) {
      for (const share of degreeShares(params(doMiSolDo, { length }), 3000).values()) {
        expect(share).toBeGreaterThan(0.3);
        expect(share).toBeLessThan(0.37);
      }
    }
  });

  it("asks the ends of the scale as often as the middle, though shapes pass through the middle more", () => {
    const shares = degreeShares(params(diatonic, { length: 3 }), 3000);
    expect(shares.size).toBe(7);
    for (const share of shares.values()) {
      expect(share).toBeGreaterThan(0.12);
      expect(share).toBeLessThan(0.165);
    }
  });

  it("still varies long melodies", () => {
    const counts = new Map<string, number>();
    for (let seed = 0n; seed < 1000n; seed++) {
      const key = names(generate(params(diatonic, { length: 5 }), seed));
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBeGreaterThan(40);
    expect(Math.max(...counts.values()) / 1000).toBeLessThan(0.1);
  });

  it("starts on the degree just asked by the repeat weight, as one note would", () => {
    const startsOn = (repeat?: { previous: ScaleDegree | undefined; weight: number }) => {
      let count = 0;
      for (let seed = 0; seed < 3000; seed++) {
        const item = dictation.generate(params(doMiSol, { length: 2 }), { key: 0, random: seededRandomSource(BigInt(seed)), degreeWeights: new Map(), ...(repeat ? { repeat } : {}) });
        if (item.expected[0].degree === five) count++;
      }
      return count / 3000;
    };
    // A third of melodies start on sol; at half weight that is 0.5 / (0.5 + 2) of them, as for one note of three.
    expect(startsOn()).toBeGreaterThan(0.29);
    expect(startsOn({ previous: five, weight: 0.5 })).toBeGreaterThan(0.16);
    expect(startsOn({ previous: five, weight: 0.5 })).toBeLessThan(0.24);
    expect(startsOn({ previous: five, weight: 0 })).toBe(0);
  });

  it("steps between two octaves of one degree by the repeat weight, never with Never", () => {
    const octaveSteps = (weight: number) => {
      let count = 0;
      for (let seed = 0; seed < 2000; seed++) {
        const item = dictation.generate(params(doMiSolDo, { length: 2 }), { key: 0, random: seededRandomSource(BigInt(seed)), degreeWeights: new Map(), repeat: { previous: undefined, weight } });
        if (item.expected[0].degree === item.expected[1].degree) count++;
      }
      return count / 2000;
    };
    expect(octaveSteps(1)).toBeGreaterThan(0.03);
    expect(octaveSteps(0.5)).toBeLessThan(octaveSteps(1) * 0.75);
    expect(octaveSteps(0)).toBe(0);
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

  it("identifies the notes, length, context, cadence and range", () => {
    expect(dictation.identity(params(doMiSol, { length: 3 }))).toBe("dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave");
    expect(dictation.identity(params(doMiSolDo, { length: 5, context: "drone" as KeyContext }))).toBe(
      "dictation|0.0,4.0,7.0,0.1|len5|drone|every|oneOctave",
    );
  });

  it("names the shapes in the identity only when they aren't all allowed", () => {
    expect(dictation.identity(params(doMiSol, { shapes: ["chordOutline", "run"] }))).toBe(
      "dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave|run+chordOutline",
    );
    expect(dictation.identity(params(doMiSol, { shapes: [...melodyShapes].reverse() }))).toBe(dictation.identity(params(doMiSol)));
  });

  it("ends the identity with noResolve, after the shapes, only without the resolution", () => {
    expect(dictation.identity(params(doMiSol, { resolve: true }))).toBe(dictation.identity(params(doMiSol)));
    expect(dictation.identity(params(doMiSol, { resolve: false, shapes: ["run"] }))).toBe(
      "dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave|run|noResolve",
    );
    expect(dictation.identity(params(doMiSol, { length: 1, resolve: false }))).toBe("dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave|noResolve");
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

  it("is one harder without the resolution to do, up to five", () => {
    expect(dictationDifficulty(1, 3, "cadence", false)).toBe(2);
    expect(dictation.defaultDifficulty(params(doMiSol, { length: 2, resolve: false }))).toBe(3);
    expect(dictation.defaultDifficulty(params(diatonic, { length: 4, resolve: false }))).toBe(5);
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

  const steps = (pitches: readonly number[], noteDuration: number, lastHold = 2) =>
    pitches.map((pitch, index) => noteEvent([pitch], index * noteDuration, (index === pitches.length - 1 ? lastHold : 1) * noteDuration));

  it("without the resolution, plays the correct melody back after a wrong answer, over a drone until it ends", () => {
    const noResolve = { resolve: false };
    expect(dictation.feedbackEvents(melodyItem, params(doMiSolDo, noResolve), 0.5)).toEqual(melodyEvents(0.5));
    expect(dictation.feedbackEvents(melodyItem, params(doMiSolDo, { ...noResolve, context: "drone" }), 0.5)).toEqual([
      ...melodyEvents(0.5),
      ...droneEvents(0, 0, 3 * 0.5 + 0.75),
    ]);
  });

  it("plays nothing after a right answer without the resolution", () => {
    expect(dictation.feedbackEvents(melodyItem, params(doMiSolDo, { resolve: false }), 0.5, 72)).toEqual([]);
  });

  it("after a wrong answer, plays the correct melody and goes on from its last note to do", () => {
    const toSol = itemOf(note(one), note(three), note(five));
    expect(dictation.feedbackEvents(toSol, params(doMiSol), 0.5)).toEqual(steps([60, 64, 67, 69, 71, 72], 0.5));
    expect(dictation.feedbackEvents(melodyItem, params(doMiSolDo), 0.5)).toEqual(steps([60, 64, 67, 72], 0.5));
    expect(dictation.feedbackEvents(toSol, params(doMiSol, { context: "drone" }), 0.5)).toEqual([
      ...steps([60, 64, 67, 69, 71, 72], 0.5),
      ...droneEvents(0, 0, 5 * 0.5 + 1),
    ]);
  });

  it("after a right answer, plays only the steps from the note played to do, in its octave", () => {
    const toMi = itemOf(note(five), note(three));
    expect(dictation.feedbackEvents(toMi, params(doMiSol), 0.5, 64)).toEqual(steps([62, 60], 0.5));
    expect(dictation.feedbackEvents(toMi, params(doMiSol), 0.5, 76)).toEqual(steps([74, 72], 0.5));
    expect(dictation.feedbackEvents(itemOf(note(five)), params(doMiSol, { length: 1 }), 0.5, 67)).toEqual(steps([69, 71, 72], 0.5));
  });

  it("plays nothing after a right answer that ends on do, even over a drone", () => {
    expect(dictation.feedbackEvents(melodyItem, params(doMiSolDo), 0.5, 72)).toEqual([]);
    expect(dictation.feedbackEvents(melodyItem, params(doMiSolDo, { context: "drone" }), 0.5, 72)).toEqual([]);
  });
});
