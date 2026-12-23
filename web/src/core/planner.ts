import type { Exercise } from "./curriculum/course";
import { chooseExercise } from "./curriculum/exerciseChoice";
import type { ExerciseChoice, PreviousExercise } from "./curriculum/exerciseChoice";
import { heardNotes } from "./exercises/exerciseType";
import type { ExerciseType, Item } from "./exercises/exerciseType";
import { allKeys } from "./key";
import type { Key } from "./key";
import { RandomSource, randomElement, systemRandomSource } from "./randomSource";
import { RepeatedNotes, defaultRepeatedNotes, repeatedNotesWeights } from "./repeatedNotes";
import type { ScaleDegree } from "./scaleDegree";

/**
 * Plans items in blocks of `blockLength`: each block is in one key and one key context, and the key changes when a
 * block starts. Chooses each item's exercise and degree weights, and has the exercise type generate the item.
 */
export class Planner {
  fixedKey: Key | undefined;
  private key: Key | undefined;
  /** Undefined until the first item after a restart. */
  private itemsInBlock: number | undefined;
  /** The first exercise of the current block, which sets its context. */
  private blockOpener: Exercise | undefined;
  private previousExercise: PreviousExercise | undefined;
  private previousDegree: ScaleDegree | undefined;
  /** How many notes in a row, to the last one asked, were `previousDegree`. */
  private previousRun = 0;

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
   * The exercise of the next item, one of `choices()` by weight: any at the start of a block, then those in the
   * block's context, with the exercise just asked weighing less (see `chooseExercise`). Call it once before each `next`.
   */
  exerciseFor(choices: () => readonly ExerciseChoice[]): ExerciseChoice {
    const startsBlock = this.startsBlock;
    const previous = this.previousExercise;
    // A block's first item discounts the exercise just asked once, not for its whole run, so a long run of one
    // exercise doesn't all but force the other context next.
    const choice = startsBlock
      ? chooseExercise(choices(), undefined, this.random, previous && { id: previous.id, run: 1 })
      : chooseExercise(choices(), this.blockOpener, this.random, previous);
    if (startsBlock) this.blockOpener = choice.exercise;
    const { id } = choice.exercise;
    this.previousExercise = { id, run: id === previous?.id ? previous.run + 1 : 1 };
    return choice;
  }

  /** `baseWeights` are the degrees' weights before the repeat weight; a degree without one weighs 1. */
  next<Params>(type: ExerciseType<Params>, params: Params, baseWeights: ReadonlyMap<ScaleDegree, number> = new Map()): Item {
    const key = this.nextItemKey();
    const degreeWeights = this.withRepeatWeight(type.degrees(params), baseWeights);
    const { repeat: repeatWeight, other } = repeatedNotesWeights(this.repeatedNotes);
    const repeat = { previous: this.previousDegree, run: Math.max(1, this.previousRun), weight: repeatWeight / other };
    const item = type.generate(params, { key, random: this.random, degreeWeights, repeat, baseDegreeWeights: baseWeights });
    for (const { degree } of heardNotes(item)) {
      this.previousRun = degree === this.previousDegree ? this.previousRun + 1 : 1;
      this.previousDegree = degree;
    }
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
    this.blockOpener = undefined;
    this.previousExercise = undefined;
    this.previousDegree = undefined;
    this.previousRun = 0;
  }

  /**
   * The degree just asked is weighted by `repeatedNotes` against each other degree, once for each time in a row it was
   * asked. By default a first repeat is half as likely, a second a quarter, a third an eighth: less likely, so a
   * repeat doesn't feel stuck, and less with each, so runs die out fast, but possible, so the next degree can't be
   * predicted from the last (with two degrees, never repeating makes the questions strictly alternate). It multiplies
   * the base weights, so a repeat weight of 0 still rules the degree out.
   */
  private withRepeatWeight(degrees: readonly ScaleDegree[], baseWeights: ReadonlyMap<ScaleDegree, number>): Map<ScaleDegree, number> {
    const { repeat, other } = repeatedNotesWeights(this.repeatedNotes);
    const run = Math.max(1, this.previousRun);
    return new Map(
      degrees.map((degree) => [degree, (baseWeights.get(degree) ?? 1) * (degree === this.previousDegree ? repeat ** run : other ** run)]),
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
