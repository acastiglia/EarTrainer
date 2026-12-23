import { describe, expect, it } from "vitest";
import {
  Planner,
  ScaleDegree,
  builtInNoteSet,
  builtInNoteSets,
  coreExercises,
  defaultPlannerSettings,
  emptyCurriculumProgress,
  exerciseChoices,
  expectedPitches,
  dictation,
  makeNoteSet,
  pitchOf,
  seededRandomSource,
  SessionHistory,
  scaleDegrees,
} from "../src/core";
import type { Exercise, ExerciseChoice, DictationParams, Item, NoteSet, RandomSource, RepeatedNotes } from "../src/core";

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
    return questionOf(this.planner.next(dictation, { tones: this.noteSet, context: "cadence", length: 1, cadenceFrequency: "every", range: "oneOctave" }));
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

  /** How often the degree after a run of `run` of one degree repeats it, over runs of exactly that length so far. */
  const repeatRate = (degrees: readonly ScaleDegree[], run: number) => {
    let runs = 0;
    let repeats = 0;
    let length = 0;
    for (let index = 0; index < degrees.length - 1; index++) {
      length = index > 0 && degrees[index] === degrees[index - 1] ? length + 1 : 1;
      if (length !== run) continue;
      runs++;
      if (degrees[index + 1] === degrees[index]) repeats++;
    }
    return repeats / runs;
  };

  const repeatCases = [
    ["never", 0, 1],
    ["rarely", 1, 4],
    ["sometimes", 1, 2],
    ["anyTime", 1, 1],
  ] as const;

  it("repeats the last degree at its weight against each other degree, and again at the square of it", () => {
    for (const [repeatedNotes, repeatWeight, otherWeight] of repeatCases) {
      for (const [id, count] of [["doMiSol", 3], ["diatonic", 7], ["chromatic", 12]] as const) {
        const generator = makeGenerator(noteSet(id), 5, 3n);
        generator.repeatedNotes = repeatedNotes;
        const degrees = Array.from({ length: 40_000 }, () => generator.next().degree);
        const ratio = repeatWeight / otherWeight;
        const first = ratio / (ratio + count - 1);
        expect(Math.abs(repeatRate(degrees, 1) - first), `${repeatedNotes} ${id}`).toBeLessThan(0.01);
        if (repeatWeight > 0 && count < 12) {
          const second = ratio ** 2 / (ratio ** 2 + count - 1);
          expect(Math.abs(repeatRate(degrees, 2) - second), `${repeatedNotes} ${id} twice`).toBeLessThan(0.03);
        }
      }
    }
  });

  it("starts a melody on the last degree asked at the repeat weight, as for one note", () => {
    for (const [repeatedNotes, repeatWeight, otherWeight] of repeatCases) {
      const planner = new Planner(5, seededRandomSource(4n), repeatedNotes);
      const params: DictationParams = { tones: noteSet("doMiSol"), length: 2, context: "cadence", cadenceFrequency: "every", range: "oneOctave" };
      let starts = 0;
      let afterOne = 0;
      let previous = planner.next(dictation, params);
      for (let index = 0; index < 8000; index++) {
        const item = planner.next(dictation, params);
        // Only after a melody ending on a single note of its degree, a run of one; a run of two weighs the square.
        const [beforeLast, last] = previous.expected.map(({ degree }) => degree);
        if (beforeLast !== last) {
          afterOne++;
          if (item.expected[0].degree === last) starts++;
        }
        previous = item;
      }
      const expected = repeatWeight / (repeatWeight + otherWeight * 2);
      expect(Math.abs(starts / afterOne - expected), repeatedNotes).toBeLessThan(0.02);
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
    expect(Math.abs(repeatRate(degrees, 1) - 1 / 3)).toBeLessThan(0.02);
    expect(Math.abs(repeatRate(degrees, 2) - 1 / 5)).toBeLessThan(0.03);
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

describe("Planner blocks", () => {
  const params = (noteSetID: string): DictationParams => ({ tones: noteSet(noteSetID), context: "cadence", length: 1, cadenceFrequency: "every", range: "oneOctave" });
  const exercise = (id: string, noteSetID: string): Exercise => ({ id, type: "dictation", params: params(noteSetID), difficulty: 1, core: true });
  const choice = (target: Exercise, weight = 4): ExerciseChoice => ({ exercise: target, status: "frontier", weight });
  const doMiSol = exercise("a", "doMiSol");
  const diatonic = exercise("b", "diatonic");
  const drone: Exercise = { ...exercise("c", "doMiSol"), params: { ...params("doMiSol"), context: "drone" } };

  /** The exercise and key of each of `count` items, choosing among `choices` at each block. */
  function plan(planner: Planner, choices: readonly ExerciseChoice[], count: number) {
    return Array.from({ length: count }, () => {
      const { exercise: chosen } = planner.exerciseFor(() => choices);
      const { key } = planner.next(dictation, chosen.params);
      return { id: chosen.id, key };
    });
  }

  it("changes key at the start of every block of the given length", () => {
    const planner = new Planner(3, seededRandomSource(4n));
    const keys = Array.from({ length: 12 }, () => planner.next(dictation, params("diatonic")).key);
    for (let start = 0; start < 12; start += 3) {
      expect(new Set(keys.slice(start, start + 3)).size, `block at ${start}`).toBe(1);
      if (start > 0) expect(keys[start]).not.toBe(keys[start - 1]);
    }
  });

  it("keeps one key and one key context through each block, and mixes its exercises from item to item", () => {
    const planner = new Planner(4, seededRandomSource(2n));
    const items = plan(planner, [choice(doMiSol), choice(diatonic), choice(drone)], 4000);
    let mixed = 0;
    for (let start = 0; start < items.length; start += 4) {
      const block = items.slice(start, start + 4);
      expect(new Set(block.map(({ key }) => key)).size).toBe(1);
      const ids = new Set(block.map(({ id }) => id));
      if (ids.has("c")) expect(ids.size).toBe(1);
      else if (ids.size > 1) mixed += 1;
    }
    const cadenceBlocks = items.filter(({ id }, index) => index % 4 === 0 && id !== "c").length;
    expect(mixed / cadenceBlocks).toBeGreaterThan(0.9);
  });

  it("makes the exercise just asked less likely within a block, more so the longer its run", () => {
    const planner = new Planner(1_000_000, seededRandomSource(5n));
    const items = plan(planner, [choice(doMiSol, 4), choice(diatonic, 1)], 20_000);
    /** How often a run of exactly `run` items of "a" goes on to another. */
    const stays = (run: number) => {
      let after = 0;
      let same = 0;
      for (let index = run; index < items.length; index++) {
        const isRun = items.slice(index - run, index).every(({ id }) => id === "a") && (index === run || items[index - run - 1].id !== "a");
        if (!isRun) continue;
        after += 1;
        if (items[index].id === "a") same += 1;
      }
      return same / after;
    };
    // 4 × 0.5^run against 1.
    expect(Math.abs(stays(1) - 2 / 3)).toBeLessThan(0.03);
    expect(Math.abs(stays(2) - 1 / 2)).toBeLessThan(0.03);
    expect(Math.abs(stays(3) - 1 / 3)).toBeLessThan(0.04);
  });

  it("discounts the previous exercise only once when a block starts", () => {
    const planner = new Planner(5, seededRandomSource(6n));
    const items = plan(planner, [choice(doMiSol, 1), choice(drone, 1)], 20_000);
    let again = 0;
    for (let start = 5; start < items.length; start += 5) if (items[start].id === items[start - 1].id) again += 1;
    expect(Math.abs(again / (items.length / 5 - 1) - 1 / 3)).toBeLessThan(0.03);
  });

  it("weighs the choices for every item", () => {
    const planner = new Planner(5, seededRandomSource(2n));
    let calls = 0;
    for (let index = 0; index < 15; index++) {
      const { exercise: chosen } = planner.exerciseFor(() => {
        calls += 1;
        return [choice(doMiSol)];
      });
      planner.next(dictation, chosen.params);
    }
    expect(calls).toBe(15);
  });

  it("gives the same exercise every block when it is the only one with weight", () => {
    const planner = new Planner(2, seededRandomSource(3n));
    const items = plan(planner, [choice(doMiSol, 4), choice(diatonic, 0)], 10);
    expect(items.every(({ id }) => id === "a")).toBe(true);
  });

  it("opens a new block's context afresh after restart", () => {
    const planner = new Planner(5, seededRandomSource(3n));
    const choices = [choice(doMiSol), choice(drone)];
    const contexts = new Set<string>();
    for (let index = 0; index < 100; index++) {
      plan(planner, choices, 2);
      planner.restart();
      contexts.add(plan(planner, choices, 1)[0].id);
    }
    expect(contexts).toEqual(new Set(["a", "c"]));
  });

  it("asks a one-exercise course the same seeded sequence as before blocks", () => {
    const course = { ...scaleDegrees.courses[2], exercises: coreExercises(scaleDegrees.courses[2]) };
    const choices = exerciseChoices(course, emptyCurriculumProgress, new SessionHistory(), new Date(), defaultPlannerSettings);
    const planner = new Planner(5, seededRandomSource(42n));
    const questions = Array.from({ length: 12 }, () => {
      const { exercise: chosen } = planner.exerciseFor(() => choices);
      return questionOf(planner.next(dictation, chosen.params));
    }).map(({ key, degree, octave }) => [key, degree, octave]);
    expect(questions).toEqual([
      [8, 0, 0], [8, 4, 0], [8, 7, 0], [8, 7, 0], [8, 4, 0], [5, 4, 0],
      [5, 7, 0], [5, 0, 0], [5, 0, 1], [5, 7, 0], [7, 4, 0], [7, 0, 1],
    ]);
  });
});

describe("Planner degree weights", () => {
  const doMiSol: DictationParams = { tones: noteSet("doMiSol"), context: "cadence", length: 1, cadenceFrequency: "every", range: "oneOctave" };

  function shares(planner: Planner, baseWeights: ReadonlyMap<ScaleDegree, number>, count = 12_000) {
    const degrees = Array.from({ length: count }, () => planner.next(dictation, doMiSol, baseWeights).expected[0].degree);
    const shareOf = (degree: ScaleDegree) => degrees.filter((candidate) => candidate === degree).length / count;
    return { degrees, shareOf };
  }

  it("asks degrees in proportion to their base weights", () => {
    const planner = new Planner(5, seededRandomSource(12n), "anyTime");
    const { shareOf } = shares(planner, new Map([[ScaleDegree.three, 2]]));
    expect(Math.abs(shareOf(ScaleDegree.three) - 0.5)).toBeLessThan(0.015);
    expect(Math.abs(shareOf(ScaleDegree.one) - 0.25)).toBeLessThan(0.015);
  });

  it("accepts fractional weights", () => {
    const planner = new Planner(5, seededRandomSource(13n), "anyTime");
    const { shareOf } = shares(planner, new Map([[ScaleDegree.five, 1.5]]));
    expect(Math.abs(shareOf(ScaleDegree.five) - 1.5 / 3.5)).toBeLessThan(0.015);
  });

  it("multiplies the repeat weight into the base weights", () => {
    const planner = new Planner(5, seededRandomSource(14n), "sometimes");
    const { degrees } = shares(planner, new Map([[ScaleDegree.three, 2]]));
    const afterOneMi = degrees.slice(0, -1).flatMap((degree, index) =>
      degree === ScaleDegree.three && degrees[index - 1] !== ScaleDegree.three ? [degrees[index + 1]] : [],
    );
    const repeats = afterOneMi.filter((degree) => degree === ScaleDegree.three).length / afterOneMi.length;
    expect(Math.abs(repeats - 2 / (2 + 2 + 2))).toBeLessThan(0.02);
  });

  it("never repeats with Never, whatever the base weights", () => {
    const planner = new Planner(5, seededRandomSource(15n), "never");
    const { degrees } = shares(planner, new Map([[ScaleDegree.three, 3]]), 2_000);
    for (let index = 1; index < degrees.length; index++) expect(degrees[index]).not.toBe(degrees[index - 1]);
  });
});
