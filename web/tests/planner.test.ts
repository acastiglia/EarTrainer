import { describe, expect, it } from "vitest";
import { Planner, ScaleDegree, builtInNoteSet, builtInNoteSets, expectedPitches, identify, makeNoteSet, pitchOf, seededRandomSource } from "../src/core";
import type { Item, NoteSet, RandomSource, RepeatedNotes } from "../src/core";

const noteSet = (id: string): NoteSet => builtInNoteSet(id)!;

/** An Identify item, with its one note's degree, octave and pitch at hand. */
interface Question {
  key: number;
  degree: ScaleDegree;
  octave: number;
  target: number;
}

const questionOf = (item: Item): Question => ({ key: item.key, ...item.expected[0], target: expectedPitches(item)[0] });

const noteOf = (question: Question) => ({ degree: question.degree, octave: question.octave });

/** A planner of Identify items from `noteSet`, which can change between items. */
class IdentifyPlanner {
  readonly planner: Planner;

  constructor(
    public noteSet: NoteSet,
    itemsPerKey = 5,
    random?: RandomSource,
  ) {
    this.planner = new Planner(itemsPerKey, random);
  }

  get repeatedNotes(): RepeatedNotes {
    return this.planner.repeatedNotes;
  }

  set repeatedNotes(repeatedNotes: RepeatedNotes) {
    this.planner.repeatedNotes = repeatedNotes;
  }

  set fixedKey(key: number | undefined) {
    this.planner.fixedKey = key;
  }

  next(): Question {
    return questionOf(this.planner.next(identify, { tones: this.noteSet, context: "cadence", cadenceFrequency: "every", range: "oneOctave" }));
  }

  restart(): void {
    this.planner.restart();
  }
}

function makeGenerator(set: NoteSet = noteSet("diatonic"), questionsPerKey = 5, seed = 1n) {
  return new IdentifyPlanner(set, questionsPerKey, seededRandomSource(seed));
}

describe("Planner", () => {
  it("changes key every questionsPerKey questions", () => {
    const generator = makeGenerator(noteSet("diatonic"), 5);
    const questions = Array.from({ length: 50 }, () => generator.next());
    for (let block = 0; block < 50; block += 5) {
      const keys = new Set(questions.slice(block, block + 5).map((question) => question.key));
      expect(keys.size, `block at ${block}`).toBe(1);
    }
  });

  it("begins a full run in a new key after restart", () => {
    const generator = makeGenerator(noteSet("diatonic"), 5);
    for (let index = 0; index < 3; index++) generator.next();
    generator.restart();
    const keys = Array.from({ length: 10 }, () => generator.next().key);
    expect(new Set(keys.slice(0, 5)).size).toBe(1);
    expect(new Set(keys.slice(5)).size).toBe(1);
    expect(keys[4]).not.toBe(keys[5]);
  });

  it("uses the fixed key for every question", () => {
    const generator = makeGenerator(noteSet("diatonic"), 1);
    generator.fixedKey = 6;
    for (let index = 0; index < 30; index++) expect(generator.next().key).toBe(6);
  });

  it("returns to random keys when the fixed key is cleared", () => {
    const generator = makeGenerator(noteSet("diatonic"), 1);
    generator.fixedKey = 6;
    generator.next();
    generator.fixedKey = undefined;
    const keys = new Set(Array.from({ length: 50 }, () => generator.next().key));
    expect(keys.size).toBeGreaterThan(1);
  });

  it("never repeats the previous tonic", () => {
    const generator = makeGenerator(noteSet("diatonic"), 1);
    let previous = generator.next().key;
    for (let index = 0; index < 200; index++) {
      const { key } = generator.next();
      expect(key).not.toBe(previous);
      previous = key;
    }
  });

  const repeatCases = [
    ["never", 0, 1],
    ["rarely", 1, 4],
    ["sometimes", 1, 2],
    ["anyTime", 1, 1],
  ] as const;

  it("repeats the last degree at its weight against each other degree", () => {
    for (const [repeatedNotes, repeatWeight, otherWeight] of repeatCases) {
      for (const [id, count] of [["doMiSol", 3], ["diatonic", 7], ["chromatic", 12]] as const) {
        const generator = makeGenerator(noteSet(id), 5, 3n);
        generator.repeatedNotes = repeatedNotes;
        const degrees = Array.from({ length: 20_000 }, () => generator.next().degree);
        const repeats = degrees.slice(1).filter((degree, index) => degree === degrees[index]).length;
        const expected = repeatWeight / (repeatWeight + otherWeight * (count - 1));
        expect(Math.abs(repeats / (degrees.length - 1) - expected), `${repeatedNotes} ${id}`).toBeLessThan(0.01);
      }
    }
  });

  it("repeats Sometimes by default", () => {
    const generator = makeGenerator(noteSet("doMiSol"));
    expect(generator.repeatedNotes).toBe("sometimes");
  });

  it("asks every degree equally often whatever the repeated notes setting", () => {
    for (const [repeatedNotes] of repeatCases) {
      const generator = makeGenerator(noteSet("diatonic"), 5, 21n);
      generator.repeatedNotes = repeatedNotes;
      const degrees = Array.from({ length: 14_000 }, () => generator.next().degree);
      for (const degree of noteSet("diatonic").degrees) {
        const share = degrees.filter((candidate) => candidate === degree).length / degrees.length;
        expect(Math.abs(share - 1 / 7), repeatedNotes).toBeLessThan(0.015);
      }
    }
  });

  it("applies a changed repeated notes setting from the next question", () => {
    const generator = makeGenerator(noteSet("doMiSol"));
    generator.repeatedNotes = "never";
    let previous = generator.next().degree;
    for (let index = 0; index < 100; index++) {
      const { degree } = generator.next();
      expect(degree).not.toBe(previous);
      previous = degree;
    }
  });

  it("asks every degree equally often with repeats allowed", () => {
    const generator = makeGenerator(noteSet("diatonic"), 5, 17n);
    const degrees = Array.from({ length: 14_000 }, () => generator.next().degree);
    for (const degree of noteSet("diatonic").degrees) {
      const share = degrees.filter((candidate) => candidate === degree).length / degrees.length;
      expect(Math.abs(share - 1 / 7)).toBeLessThan(0.015);
    }
  });

  it("asks each degree of Do, Mi, Sol, Do equally often", () => {
    const generator = new IdentifyPlanner(noteSet("doMiSolDo"), 5, seededRandomSource(11n));
    const questions = Array.from({ length: 6_000 }, () => generator.next());
    for (const degree of noteSet("doMiSolDo").degrees) {
      const share = questions.filter((question) => question.degree === degree).length / questions.length;
      expect(Math.abs(share - 1 / 3)).toBeLessThan(0.03);
    }
    const tonics = questions.filter((question) => question.degree === ScaleDegree.one);
    const upperShare = tonics.filter((question) => question.octave === 1).length / tonics.length;
    expect(Math.abs(upperShare - 0.5)).toBeLessThan(0.05);
  });

  it("draws notes from the note set", () => {
    for (const set of builtInNoteSets) {
      const generator = makeGenerator(set, 5, 5n);
      for (let index = 0; index < 100; index++) {
        expect(set.notes).toContainEqual(noteOf(generator.next()));
      }
    }
  });

  it("asks for the upper do in Do, Mi, Sol, Do", () => {
    const generator = new IdentifyPlanner(noteSet("doMiSolDo"), 5, seededRandomSource(9n));
    const upper = Array.from({ length: 100 }, () => generator.next()).filter((question) => question.octave === 1);
    expect(upper.length).toBeGreaterThan(0);
    for (const question of upper) {
      expect(question.degree).toBe(ScaleDegree.one);
      expect(question.target).toBe(pitchOf(question.key, ScaleDegree.one) + 12);
    }
  });

  it("asks only the five degrees of Do, Mi, Fa, Sol, Ti", () => {
    const generator = makeGenerator(noteSet("doMiSolFaTi"), 5, 13n);
    const questions = Array.from({ length: 200 }, () => generator.next());
    expect(new Set(questions.map((question) => question.degree))).toEqual(
      new Set([ScaleDegree.one, ScaleDegree.three, ScaleDegree.four, ScaleDegree.five, ScaleDegree.seven]),
    );
    expect(questions.every((question) => question.octave === 0)).toBe(true);
  });

  it("doesn't simply alternate the degrees of a two-degree set", () => {
    const set = makeNoteSet("custom", "Ti, Re", [{ degree: ScaleDegree.seven, octave: 0 }, { degree: ScaleDegree.two, octave: 1 }])!;
    const generator = makeGenerator(set, 5, 7n);
    const degrees = Array.from({ length: 6_000 }, () => generator.next().degree);
    expect(new Set(degrees)).toEqual(new Set([ScaleDegree.seven, ScaleDegree.two]));
    const repeats = degrees.slice(1).filter((degree, index) => degree === degrees[index]).length;
    expect(Math.abs(repeats / (degrees.length - 1) - 1 / 3)).toBeLessThan(0.02);
  });

  it("applies a changed note set to the next question", () => {
    const generator = makeGenerator(noteSet("chromatic"));
    generator.next();
    generator.noteSet = noteSet("doMiSol");
    for (let index = 0; index < 50; index++) {
      expect(noteSet("doMiSol").degrees).toContain(generator.next().degree);
    }
  });

  it("is deterministic for a seed", () => {
    const a = makeGenerator(noteSet("diatonic"), 5, 42n);
    const b = makeGenerator(noteSet("diatonic"), 5, 42n);
    for (let index = 0; index < 20; index++) {
      const [qa, qb] = [a.next(), b.next()];
      expect([qa.key, qa.degree]).toEqual([qb.key, qb.degree]);
    }
  });

  it("asks the same seeded sequence as the question generator it replaced", () => {
    const generator = makeGenerator(noteSet("doMiSolDo"), 5, 42n);
    const questions = Array.from({ length: 12 }, () => generator.next()).map(({ key, degree, octave }) => [key, degree, octave]);
    expect(questions).toEqual([
      [8, 0, 0], [8, 4, 0], [8, 7, 0], [8, 7, 0], [8, 4, 0], [5, 4, 0],
      [5, 7, 0], [5, 0, 0], [5, 0, 1], [5, 7, 0], [7, 4, 0], [7, 0, 1],
    ]);
  });

  it("produces questions with the system random source", () => {
    const generator = new IdentifyPlanner(noteSet("doMiSol"));
    expect(noteSet("doMiSol").degrees).toContain(generator.next().degree);
  });
});
