import type { ExerciseType, Item } from "./exercises/exerciseType";
import { allKeys } from "./key";
import type { Key } from "./key";
import { RandomSource, randomElement, systemRandomSource } from "./randomSource";
import { RepeatedNotes, defaultRepeatedNotes, repeatedNotesWeights } from "./repeatedNotes";
import type { ScaleDegree } from "./scaleDegree";

/** Chooses each item's key and degree weights, and has the exercise type generate it. */
export class Planner {
  fixedKey: Key | undefined;
  private key: Key | undefined;
  private itemsInKey = 0;
  private previousDegree: ScaleDegree | undefined;

  constructor(
    private readonly itemsPerKey = 5,
    private readonly random: RandomSource = systemRandomSource,
    public repeatedNotes: RepeatedNotes = defaultRepeatedNotes,
  ) {}

  next<Params>(type: ExerciseType<Params>, params: Params): Item {
    const key = this.currentKey();
    const degreeWeights = this.degreeWeights(type.degrees(params));
    const item = type.generate(params, { key, random: this.random, degreeWeights });
    this.previousDegree = item.expected.at(-1)?.degree;
    this.itemsInKey += 1;
    return item;
  }

  /**
   * Starts afresh, as for a new session: the next item opens a full run of
   * `itemsPerKey` items in a new random key, and may use any degree.
   */
  restart(): void {
    this.key = undefined;
    this.itemsInKey = 0;
    this.previousDegree = undefined;
  }

  /**
   * The degree just asked is weighted by `repeatedNotes` against each other degree. By default it
   * is half as likely: less likely, so a repeat doesn't feel stuck, but possible, so the next degree
   * can't be predicted from the last (with two degrees, never repeating makes the questions
   * strictly alternate).
   */
  private degreeWeights(degrees: readonly ScaleDegree[]): Map<ScaleDegree, number> {
    const { repeat, other } = repeatedNotesWeights(this.repeatedNotes);
    return new Map(degrees.map((degree) => [degree, degree === this.previousDegree ? repeat : other]));
  }

  private currentKey(): Key {
    if (this.fixedKey !== undefined) return this.fixedKey;
    if (this.key !== undefined && this.itemsInKey < this.itemsPerKey) return this.key;
    const newKey = randomElement(
      allKeys.filter((key) => key !== this.key),
      this.random,
    );
    this.key = newKey;
    this.itemsInKey = 0;
    return newKey;
  }
}
