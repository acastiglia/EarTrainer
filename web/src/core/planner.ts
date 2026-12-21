import { chooseBlockExercise } from "./curriculum/exerciseChoice";
import type { ExerciseChoice } from "./curriculum/exerciseChoice";
import type { ExerciseType, Item } from "./exercises/exerciseType";
import { allKeys } from "./key";
import type { Key } from "./key";
import { RandomSource, randomElement, systemRandomSource } from "./randomSource";
import { RepeatedNotes, defaultRepeatedNotes, repeatedNotesWeights } from "./repeatedNotes";
import type { ScaleDegree } from "./scaleDegree";

/**
 * Plans items in blocks of `blockLength`: each block is one exercise in one key, and the key changes when a block
 * starts. Chooses each block's exercise and each item's degree weights, and has the exercise type generate the item.
 */
export class Planner {
  fixedKey: Key | undefined;
  private key: Key | undefined;
  /** Undefined until the first item after a restart. */
  private itemsInBlock: number | undefined;
  private block: ExerciseChoice | undefined;
  private previousDegree: ScaleDegree | undefined;

  constructor(
    public blockLength = 5,
    private readonly random: RandomSource = systemRandomSource,
    public repeatedNotes: RepeatedNotes = defaultRepeatedNotes,
  ) {}

  /** Whether the next item starts a block. */
  get startsBlock(): boolean {
    return this.itemsInBlock === undefined || this.itemsInBlock >= this.blockLength;
  }

  /**
   * The exercise of the next item: the block's, or at the start of a block one of `choices()` by weight, never the
   * previous block's unless it is the only one weighted. Call it before `next`.
   */
  exerciseFor(choices: () => readonly ExerciseChoice[]): ExerciseChoice {
    if (this.block !== undefined && !this.startsBlock) return this.block;
    this.block = chooseBlockExercise(choices(), this.block?.exercise.id, this.random);
    return this.block;
  }

  /** `baseWeights` are the degrees' weights before the repeat weight; a degree without one weighs 1. */
  next<Params>(type: ExerciseType<Params>, params: Params, baseWeights: ReadonlyMap<ScaleDegree, number> = new Map()): Item {
    const key = this.nextItemKey();
    const degreeWeights = this.withRepeatWeight(type.degrees(params), baseWeights);
    const { repeat: repeatWeight, other } = repeatedNotesWeights(this.repeatedNotes);
    const repeat = { previous: this.previousDegree, weight: repeatWeight / other };
    const item = type.generate(params, { key, random: this.random, degreeWeights, repeat, baseDegreeWeights: baseWeights });
    this.previousDegree = item.expected.at(-1)?.degree;
    this.itemsInBlock = (this.itemsInBlock ?? 0) + 1;
    return item;
  }

  /**
   * Starts afresh, as for a new session: the next item opens a full block in a new random key, with any exercise,
   * and may use any degree.
   */
  restart(): void {
    this.key = undefined;
    this.itemsInBlock = undefined;
    this.block = undefined;
    this.previousDegree = undefined;
  }

  /**
   * The degree just asked is weighted by `repeatedNotes` against each other degree. By default it
   * is half as likely: less likely, so a repeat doesn't feel stuck, but possible, so the next degree
   * can't be predicted from the last (with two degrees, never repeating makes the questions
   * strictly alternate). It multiplies the base weights, so a repeat weight of 0 still rules the degree out.
   */
  private withRepeatWeight(degrees: readonly ScaleDegree[], baseWeights: ReadonlyMap<ScaleDegree, number>): Map<ScaleDegree, number> {
    const { repeat, other } = repeatedNotesWeights(this.repeatedNotes);
    return new Map(
      degrees.map((degree) => [degree, (baseWeights.get(degree) ?? 1) * (degree === this.previousDegree ? repeat : other)]),
    );
  }

  /** The fixed key, else the block's key, else a new random key other than the last. */
  private nextItemKey(): Key {
    const startsBlock = this.startsBlock;
    if (startsBlock) this.itemsInBlock = 0;
    if (this.fixedKey !== undefined) return this.fixedKey;
    if (this.key !== undefined && !startsBlock) return this.key;
    this.key = randomElement(
      allKeys.filter((key) => key !== this.key),
      this.random,
    );
    return this.key;
  }
}
