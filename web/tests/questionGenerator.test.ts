import { describe, expect, it } from "vitest";
import { DegreePreset, Question, QuestionGenerator, ScaleDegree, degreePresets, degreesOf, notesOf, pitchOf, seededRandomSource } from "../src/core";

const noteOf = (question: Question) => ({ degree: question.degree, octave: question.octave });

function makeGenerator(preset: DegreePreset = "diatonic", questionsPerKey = 5, seed = 1n) {
  return new QuestionGenerator(preset, questionsPerKey, seededRandomSource(seed));
}

describe("QuestionGenerator", () => {
  it("changes key every questionsPerKey questions", () => {
    const generator = makeGenerator("diatonic", 5);
    const questions = Array.from({ length: 50 }, () => generator.next());
    for (let block = 0; block < 50; block += 5) {
      const keys = new Set(questions.slice(block, block + 5).map((question) => question.key));
      expect(keys.size, `block at ${block}`).toBe(1);
    }
  });

  it("uses the fixed key for every question", () => {
    const generator = makeGenerator("diatonic", 1);
    generator.fixedKey = 6;
    for (let index = 0; index < 30; index++) expect(generator.next().key).toBe(6);
  });

  it("returns to random keys when the fixed key is cleared", () => {
    const generator = makeGenerator("diatonic", 1);
    generator.fixedKey = 6;
    generator.next();
    generator.fixedKey = undefined;
    const keys = new Set(Array.from({ length: 50 }, () => generator.next().key));
    expect(keys.size).toBeGreaterThan(1);
  });

  it("never repeats the previous tonic", () => {
    const generator = makeGenerator("diatonic", 1);
    let previous = generator.next().key;
    for (let index = 0; index < 200; index++) {
      const { key } = generator.next();
      expect(key).not.toBe(previous);
      previous = key;
    }
  });

  it("never repeats a note in a row", () => {
    for (const preset of degreePresets) {
      const generator = makeGenerator(preset, 5, 3n);
      let previous = noteOf(generator.next());
      for (let index = 0; index < 200; index++) {
        const current = noteOf(generator.next());
        expect(current).not.toEqual(previous);
        previous = current;
      }
    }
  });

  it("draws degrees from the preset", () => {
    for (const preset of degreePresets) {
      const generator = makeGenerator(preset, 5, 5n);
      for (let index = 0; index < 100; index++) {
        expect(notesOf(preset)).toContainEqual(noteOf(generator.next()));
      }
    }
  });

  it("asks for the upper do in Do, Mi, Sol, Do", () => {
    const generator = new QuestionGenerator("doMiSolDo", 5, seededRandomSource(9n));
    const upper = Array.from({ length: 100 }, () => generator.next()).filter((question) => question.octave === 1);
    expect(upper.length).toBeGreaterThan(0);
    for (const question of upper) {
      expect(question.degree).toBe(ScaleDegree.one);
      expect(question.target).toBe(pitchOf(question.key, ScaleDegree.one) + 12);
    }
  });

  it("applies a changed preset to the next question", () => {
    const generator = makeGenerator("chromatic");
    generator.next();
    generator.preset = "doMiSol";
    for (let index = 0; index < 50; index++) {
      expect(degreesOf("doMiSol")).toContain(generator.next().degree);
    }
  });

  it("is deterministic for a seed", () => {
    const a = makeGenerator("diatonic", 5, 42n);
    const b = makeGenerator("diatonic", 5, 42n);
    for (let index = 0; index < 20; index++) {
      const [qa, qb] = [a.next(), b.next()];
      expect([qa.key, qa.degree]).toEqual([qb.key, qb.degree]);
    }
  });

  it("produces questions with the system random source", () => {
    const generator = new QuestionGenerator("doMiSol");
    expect(degreesOf("doMiSol")).toContain(generator.next().degree);
  });
});
