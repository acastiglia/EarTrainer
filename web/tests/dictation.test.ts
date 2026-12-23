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
  melodyRule,
  missingCount,
  namesGiven,
  heardNotes,
  blankPositions,
  noteEvent,
  seededRandomSource,
} from "../src/core";
import type { DictationParams, Item, KeyContext, NoteSet, PresetNote } from "../src/core";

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
  context: "cadence",
  cadenceFrequency: "every",
  range: "oneOctave",
  ...changes,
});

const generate = (parameters: DictationParams, seed = 1n, degreeWeights: ReadonlyMap<ScaleDegree, number> = new Map()): Item =>
  dictation.generate(parameters, { key: 0, random: seededRandomSource(seed), degreeWeights });

const melody = (item: Item): [number, number][] => item.expected.map(({ degree, octave }) => [degree, octave]);

const names = (item: Item): string => melody(item).map(([degree, octave]) => `${degree}.${octave}`).join(" ");

/** `count` melodies from seeds 0 on, by name. */
const drawsOf = (parameters: DictationParams, count: number): string[] =>
  Array.from({ length: count }, (_, seed) => names(generate(parameters, BigInt(seed))));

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

  it("makes valid melodies on sets of two notes", () => {
    for (const tones of [miSol, doSol]) {
      for (const length of [2, 4, 6]) {
        for (let seed = 0n; seed < 10n; seed++) {
          const item = generate(params(tones, { length }), seed);
          expect(item.expected).toHaveLength(length);
          expect(item.expected.every(({ degree }) => tones.degrees.includes(degree))).toBe(true);
        }
      }
    }
  });

  it("starts on any note of the set", () => {
    const starts = new Set<number>();
    for (let seed = 0n; seed < 40n; seed++) {
      starts.add(generate(params(miSol), seed).expected[0].degree);
      starts.add(generate(params(doMiSol), seed).expected[0].degree);
    }
    expect([...starts].sort()).toEqual([one, three, five]);
  });

  it("draws every melody by the weight of its moves, exactly", () => {
    // Do, Mi, Sol in 3 notes: every one of the 27 series, weighted by hand from the rule, against 30000 draws.
    const { step, repeat, leapDecay, sameWayAfterLeap } = melodyRule;
    const weight = (moves: number[]) =>
      moves.reduce((total, move, index) => {
        const size = Math.abs(move);
        const base = size === 0 ? repeat : step * Math.pow(leapDecay, size - 1);
        const previous = moves[index - 1];
        const turnsAfterLeap = index > 0 && Math.abs(previous) >= 2 && Math.sign(move) === Math.sign(previous);
        return total * base * (turnsAfterLeap ? sameWayAfterLeap : 1);
      }, 1);
    const series = [0, 1, 2].flatMap((a) => [0, 1, 2].flatMap((b) => [0, 1, 2].map((c) => [a, b, c])));
    const weights = series.map(([a, b, c]) => weight([b - a, c - b]));
    const draws = drawsOf(params(doMiSol), 30_000);
    // Do, mi and sol are each in the same number of series by symmetry, so no degree factor moves them apart much;
    // compare the shares of a few kinds of melody instead of all 27.
    const total = weights.reduce((sum, value) => sum + value, 0);
    const expected = (test: (positions: number[]) => boolean) => series.reduce((sum, positions, index) => sum + (test(positions) ? weights[index] : 0), 0) / total;
    const kinds: ((positions: number[]) => boolean)[] = [
      ([a, b, c]) => a === b && b === c,
      ([a, b, c]) => b - a === 1 && c - b === 1,
      ([a, b, c]) => Math.abs(b - a) === 2 && c === 1,
      ([a, b]) => a === b,
    ];
    for (const kind of kinds) {
      const drawn = share(draws, (melodyNames) => kind(positionsOf(doMiSol, melodyNames)));
      expect(Math.abs(drawn - expected(kind))).toBeLessThan(0.015);
    }
  });

  it("repeats notes and changes direction freely, not only in set shapes", () => {
    const draws = drawsOf(params(diatonic, { length: 4 }), 3000);
    const steps = draws.map((melodyNames) => stepsOf(diatonic, melodyNames));
    expect(share(draws, (melodyNames) => stepsOf(diatonic, melodyNames).includes(0))).toBeGreaterThan(0.2);
    // Up then down twice, down then up then down, and a step after a repeat: none of these were a shape before.
    expect(steps.some(([a, b, c]) => a > 0 && b < 0 && c < 0)).toBe(true);
    expect(steps.some(([a, b, c]) => a < 0 && b > 0 && c < 0)).toBe(true);
    expect(steps.some(([a, b]) => a === 0 && b !== 0)).toBe(true);
  });

  it("steps most, then repeats and skips of one tone, and big leaps rarely", () => {
    const moves = drawsOf(params(diatonic, { length: 4 }), 3000).flatMap((melodyNames) => stepsOf(diatonic, melodyNames).map(Math.abs));
    const shareOf = (test: (size: number) => boolean) => moves.filter(test).length / moves.length;
    expect(shareOf((size) => size === 1)).toBeGreaterThan(shareOf((size) => size === 0));
    expect(shareOf((size) => size === 1)).toBeGreaterThan(shareOf((size) => size === 2));
    expect(shareOf((size) => size === 2)).toBeGreaterThan(shareOf((size) => size === 3));
    expect(shareOf((size) => size >= 5)).toBeLessThan(0.05);
  });

  it("tends to turn after a leap", () => {
    let same = 0;
    let turn = 0;
    for (const melodyNames of drawsOf(params(diatonic, { length: 4 }), 3000)) {
      const steps = stepsOf(diatonic, melodyNames);
      for (let index = 1; index < steps.length; index++) {
        if (Math.abs(steps[index - 1]) < 2 || steps[index] === 0) continue;
        if (Math.sign(steps[index]) === Math.sign(steps[index - 1])) same++;
        else turn++;
      }
    }
    expect(turn).toBeGreaterThan(same * 1.5);
  });

  it("leaps no wider than the exercise allows, an octave by default", () => {
    const intervals = (parameters: DictationParams) =>
      drawsOf(parameters, 500).flatMap((melodyNames) => {
        const pitches = melodyNames.split(" ").map((name) => { const [degree, octave] = name.split(".").map(Number); return degree + 12 * octave; });
        return pitches.slice(1).map((pitch, index) => Math.abs(pitch - pitches[index]));
      });
    expect(Math.max(...intervals(params(doMiSolDo, { length: 4 })))).toBe(12);
    expect(Math.max(...intervals(params(diatonic, { length: 4, maxInterval: 4 })))).toBeLessThanOrEqual(4);
  });

  it("chooses melodies containing a weighted degree more often", () => {
    const draws = (degreeWeights: ReadonlyMap<ScaleDegree, number>) =>
      Array.from({ length: 600 }, (_, seed) => names(generate(params(doMiSol, { length: 2 }), BigInt(seed), degreeWeights)));
    const hasSol = (melodyNames: string) => melodyNames.includes("7.0");
    expect(share(draws(new Map()), hasSol)).toBeLessThan(0.75);
    expect(share(draws(new Map([[five, 4]])), hasSol)).toBeGreaterThan(0.75);
  });

  it("leaves out a degree weighted zero", () => {
    const draws = Array.from({ length: 200 }, (_, seed) => names(generate(params(doMiSol, { length: 2 }), BigInt(seed), new Map([[one, 0]]))));
    expect(share(draws, (melodyNames) => melodyNames.includes("0.0"))).toBe(0);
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

  it("asks the ends of the scale as often as the middle, though lines pass through the middle more", () => {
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

  it("repeats notes within a melody whatever the Repeated notes setting", () => {
    let repeats = 0;
    for (let seed = 0; seed < 500; seed++) {
      const item = dictation.generate(params(doMiSol, { length: 3 }), { key: 0, random: seededRandomSource(BigInt(seed)), degreeWeights: new Map(), repeat: { previous: undefined, weight: 0 } });
      if (item.expected.some((current, index) => index > 0 && current.degree === item.expected[index - 1].degree)) repeats++;
    }
    expect(repeats).toBeGreaterThan(50);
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

describe("filling in missing notes", () => {
  const fill = (missing: number, changes: Partial<DictationParams> = {}) => params(doMiSolDo, { length: 3, missing, ...changes });

  it("leaves `missing` notes blank, in order, and gives the rest", () => {
    for (let seed = 0n; seed < 50n; seed++) {
      for (const [length, missing] of [[3, 1], [4, 2], [6, 5]] as const) {
        const item = generate(params(diatonic, { length, missing }), seed);
        expect(item.melody).toHaveLength(length);
        expect(item.blanks).toHaveLength(missing);
        expect([...item.blanks!].sort((a, b) => a - b)).toEqual(item.blanks);
        expect(new Set(item.blanks).size).toBe(missing);
        expect(item.expected).toEqual(item.blanks!.map((index) => item.melody![index]));
        expect(item.given).toEqual(item.melody!.filter((_, index) => !item.blanks!.includes(index)));
        expect(heardNotes(item)).toEqual(item.melody);
        expect(blankPositions(item)).toEqual(item.blanks);
      }
    }
  });

  it("asks every note unless fewer than all are missing", () => {
    for (const missing of [0, 3, 4, 1.5]) {
      const item = generate(fill(missing), 3n);
      expect(item.blanks).toBeUndefined();
      expect(item.melody).toBeUndefined();
      expect(item.expected).toHaveLength(3);
    }
    expect(missingCount(fill(2))).toBe(2);
    expect(missingCount(fill(3))).toBeUndefined();
    expect(missingCount(params(doMiSol, { length: 1, missing: 1 }))).toBeUndefined();
  });

  it("leaves blank anywhere, and on a weighted degree more often", () => {
    const blankDegrees = (weights: ReadonlyMap<ScaleDegree, number>) =>
      Array.from({ length: 1500 }, (_, seed) => generate(params(doMiSol, { length: 3, missing: 1 }), BigInt(seed), weights)).flatMap((item) => item.expected.map(({ degree }) => degree));
    const share = (degrees: number[], degree: number) => degrees.filter((value) => value === degree).length / degrees.length;
    const even = blankDegrees(new Map());
    for (const degree of [one, three, five]) expect(share(even, degree)).toBeGreaterThan(0.25);
    const positions = new Set(Array.from({ length: 200 }, (_, seed) => generate(fill(1), BigInt(seed)).blanks![0]));
    expect([...positions].sort()).toEqual([0, 1, 2]);
    expect(share(blankDegrees(new Map([[three, 3]])), three)).toBeGreaterThan(0.45);
  });

  it("plays the whole melody in the prompt, replay and feedback, and resolves from its last note", () => {
    const melody = [note(one), note(three), note(five)];
    const item: Item = { id: "fill", key: 0, given: [melody[0], melody[2]], expected: [melody[1]], melody, blanks: [1] };
    const full = itemOf(...melody);
    expect(dictation.replayEvents(item, fill(1), 0.5)).toEqual(dictation.replayEvents(full, params(doMiSolDo), 0.5));
    expect(dictation.feedbackEvents(item, fill(1), 0.5)).toEqual(dictation.feedbackEvents(full, params(doMiSolDo), 0.5));
    expect(dictation.promptEvents(item, fill(1), { noteDuration: 0.5, withArpeggio: false })).toEqual(
      dictation.promptEvents(full, params(doMiSolDo), { noteDuration: 0.5, withArpeggio: false }),
    );
  });

  it("grades only the missing notes", () => {
    const melody = [note(one), note(three), note(five)];
    const item: Item = { id: "fill", key: 0, given: [melody[0], melody[2]], expected: [melody[1]], melody, blanks: [1] };
    expect(dictation.grade(item, [64]).correct).toBe(true);
    expect(dictation.grade(item, [65]).notes).toHaveLength(1);
  });

  it("names the missing notes in the identity and the instruction", () => {
    expect(dictation.identity(fill(1))).toBe("dictation|0.0,4.0,7.0,0.1|len3|cadence|every|oneOctave|fill1");
    expect(dictation.identity(fill(1, { resolve: false, maxInterval: 7 }))).toBe("dictation|0.0,4.0,7.0,0.1|len3|cadence|every|oneOctave|leap7|fill1|noResolve");
    expect(dictation.identity(fill(3))).toBe(dictation.identity(params(doMiSolDo, { length: 3 })));
    expect(dictation.instruction(fill(1))).toBe("Fill in the missing note");
    expect(dictation.instruction(fill(2))).toBe("Fill in the 2 missing notes");
  });

  it.each([
    [3, 1, 4, "cadence", 2],
    [3, 2, 4, "cadence", 2],
    [4, 1, 4, "cadence", 2],
    [4, 2, 4, "cadence", 3],
    [4, 1, 6, "cadence", 3],
    [3, 1, 4, "drone", 3],
    [6, 5, 12, "drone", 4],
  ] as const)("asks %i notes with %i missing from %i over a %s at difficulty %i, below the whole melody", (length, missing, noteCount, context, difficulty) => {
    expect(dictationDifficulty(length, noteCount, context, true, missing)).toBe(difficulty);
    expect(difficulty).toBeLessThan(dictationDifficulty(length, noteCount, context));
  });

  it.each([
    [3, 1, "cadence", 2, 1],
    [4, 2, "cadence", 3, 2],
    [4, 1, "drone", 3, 2],
  ] as const)("asks %i notes with %i missing over a %s one easier with the given notes named", (length, missing, context, hidden, named) => {
    expect(dictation.defaultDifficulty(params(doMiSolDo, { length, missing, context }))).toBe(hidden);
    expect(dictation.defaultDifficulty(params(doMiSolDo, { length, missing, context, nameGiven: true }))).toBe(named);
  });

  it("ends the identity's fill part with named when the given notes are named", () => {
    expect(dictation.identity(fill(1, { nameGiven: true }))).toBe(`${dictation.identity(fill(1))}|named`);
    expect(dictation.identity(fill(1, { nameGiven: true, resolve: false }))).toBe(`${dictation.identity(fill(1))}|named|noResolve`);
    expect(dictation.identity(fill(1, { nameGiven: false }))).toBe(dictation.identity(fill(1)));
  });

  it("ignores naming the given notes without notes filled in", () => {
    const plain = params(doMiSolDo, { length: 3 });
    const named = params(doMiSolDo, { length: 3, nameGiven: true });
    expect(namesGiven(named)).toBe(false);
    expect(dictation.identity(named)).toBe(dictation.identity(plain));
    expect(dictation.defaultDifficulty(named)).toBe(dictation.defaultDifficulty(plain));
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

  it("names a narrower widest leap in the identity, for melodies only", () => {
    expect(dictation.identity(params(doMiSol, { maxInterval: 7 }))).toBe("dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave|leap7");
    expect(dictation.identity(params(doMiSol, { maxInterval: 12 }))).toBe(dictation.identity(params(doMiSol)));
    expect(dictation.identity(params(doMiSol, { maxInterval: 19 }))).toBe(dictation.identity(params(doMiSol)));
    expect(dictation.identity(params(doMiSol, { length: 1, maxInterval: 7 }))).toBe("dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave");
  });

  it("ends the identity with noResolve, after the widest leap, only without the resolution", () => {
    expect(dictation.identity(params(doMiSol, { resolve: true }))).toBe(dictation.identity(params(doMiSol)));
    expect(dictation.identity(params(doMiSol, { resolve: false, maxInterval: 5 }))).toBe(
      "dictation|0.0,4.0,7.0|len3|cadence|every|oneOctave|leap5|noResolve",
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
