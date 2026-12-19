import { allKeys, Key } from "./key";
import { DegreePreset, degreesOf, notesOf } from "./labels";
import { ScaleDegree } from "./scaleDegree";
import { Question } from "./question";
import { RandomSource, randomElement, systemRandomSource } from "./randomSource";

export class QuestionGenerator {
  fixedKey: Key | undefined;
  private key: Key | undefined;
  private questionsInKey = 0;
  private previousDegree: ScaleDegree | undefined;

  constructor(
    public preset: DegreePreset,
    private readonly questionsPerKey = 5,
    private readonly random: RandomSource = systemRandomSource,
  ) {}

  next(): Question {
    const key = this.currentKey();
    // Pick the degree first so a degree in two octaves (do in Do, Mi, Sol, Do) is asked
    // no more often than the others, then pick one of its octaves.
    const degree = randomElement(
      degreesOf(this.preset).filter((candidate) => candidate !== this.previousDegree),
      this.random,
    );
    const note = randomElement(
      notesOf(this.preset).filter((candidate) => candidate.degree === degree),
      this.random,
    );
    this.previousDegree = degree;
    this.questionsInKey += 1;
    return new Question(key, note.degree, undefined, note.octave);
  }

  /**
   * Starts afresh, as for a new session: the next question opens a full run of
   * `questionsPerKey` questions in a new random key, and may use any degree.
   */
  restart(): void {
    this.key = undefined;
    this.questionsInKey = 0;
    this.previousDegree = undefined;
  }

  private currentKey(): Key {
    if (this.fixedKey !== undefined) return this.fixedKey;
    if (this.key !== undefined && this.questionsInKey < this.questionsPerKey) return this.key;
    const newKey = randomElement(
      allKeys.filter((key) => key !== this.key),
      this.random,
    );
    this.key = newKey;
    this.questionsInKey = 0;
    return newKey;
  }
}
