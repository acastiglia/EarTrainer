import { pitchOf } from "../key";
import type { Key } from "../key";
import type { PresetNote } from "../labels";
import type { NoteEvent } from "../noteEvent";
import { transposed } from "../pitch";
import type { Pitch } from "../pitch";
import type { RandomSource } from "../randomSource";
import type { ScaleDegree } from "../scaleDegree";

/**
 * Every exercise is a melody of 1 to 6 notes for now (decided 21 Dec 2026), so there is one type. A new kind of task,
 * such as singing a note back, joins this union, `exerciseTypeIDs`, the `Exercise` union and the switches over it.
 */
export type ExerciseTypeID = "dictation";

export const exerciseTypeIDs: readonly ExerciseTypeID[] = ["dictation"];

export function isExerciseTypeID(value: unknown): value is ExerciseTypeID {
  return exerciseTypeIDs.includes(value as ExerciseTypeID);
}

/**
 * What a one-line introduction explains the first time the learner meets it: an exercise type, or a way of asking
 * one, such as `fillIn`, a melody with notes filled in.
 */
export type IntroductionID = ExerciseTypeID | "fillIn";

export function isIntroductionID(value: unknown): value is IntroductionID {
  return isExerciseTypeID(value) || value === "fillIn";
}

/** What the planner decides for an item: its key, the random source and how likely each degree is. */
export interface GenerationContext {
  key: Key;
  random: RandomSource;
  /** Relative weight per degree, the repeat weight included; a degree without one weighs 1. */
  degreeWeights: ReadonlyMap<ScaleDegree, number>;
  /**
   * How a repeated degree is weighed: `previous`, the last degree asked, if any; `run`, how many times in a row it (1 if unset)
   * was just asked; and `weight`, one repeat's weight against another degree's (0 to 1). Starting on `previous`
   * weighs `weight` to the power `run`, so each further repeat is less likely. For melodies, which apply it to their
   * first note rather than through `degreeWeights`; unset, repeats weigh as much as other degrees.
   */
  repeat?: { previous: ScaleDegree | undefined; run?: number; weight: number };
  /** `degreeWeights` without the repeat weight; `degreeWeights` if unset. */
  baseDegreeWeights?: ReadonlyMap<ScaleDegree, number>;
}

/** One generated question of an exercise. */
export interface Item {
  id: string;
  key: Key;
  /** Notes played as part of the question that are not asked for, such as an arpeggio's first notes. */
  given: PresetNote[];
  /** The notes the learner must give, in order. */
  expected: PresetNote[];
  /**
   * For a melody with notes filled in: every note of it, in order. `expected` are the notes at `blanks`, and `given`
   * the others. Unset when the learner gives every note heard after `given`.
   */
  melody?: PresetNote[];
  /** The positions in `melody` the learner fills in, in order; set with `melody`. */
  blanks?: number[];
}

/** Every note the item plays, in order: its melody, or `given` then `expected`. */
export function heardNotes(item: Item): PresetNote[] {
  return item.melody ?? [...item.given, ...item.expected];
}

/** The positions in `heardNotes` the learner gives, in order. */
export function blankPositions(item: Item): number[] {
  return item.blanks ?? item.expected.map((_, index) => item.given.length + index);
}

export interface NoteResult {
  expected: ScaleDegree;
  answered: ScaleDegree;
  correct: boolean;
}

export interface ItemResult {
  /** Whether every expected note was answered right. */
  correct: boolean;
  /** One entry per expected note. */
  notes: NoteResult[];
}

export interface PromptOptions {
  noteDuration: number;
  /** Plays the I arpeggio between the key's context and the item, as on the first item in a new key. */
  withArpeggio: boolean;
}

/** A kind of task: how its items are generated, played, answered and graded. */
export interface ExerciseType<Params> {
  id: ExerciseTypeID;
  /** Shown above the keyboard, such as "Play the 3 notes". */
  instruction(params: Params): string;
  /** The parameters that change what is heard, in a fixed order, so practice of the same exercise is compared wherever it happens. */
  identity(params: Params): string;
  /** A starting difficulty from 1 (easiest) to 5. */
  defaultDifficulty(params: Params): number;
  /** The degrees an item can ask for. */
  degrees(params: Params): readonly ScaleDegree[];
  generate(params: Params, context: GenerationContext): Item;
  /** The key's context, then the item. */
  promptEvents(item: Item, params: Params, options: PromptOptions): NoteEvent[];
  /** The item's notes without the context before them, as the Replay button plays them. */
  replayEvents(item: Item, params: Params, noteDuration: number): NoteEvent[];
  /**
   * Played after the answer. `rightLastPitch` is the last pitch played when the answer was right, so the feedback can
   * go on from it; unset after a wrong answer.
   */
  feedbackEvents(item: Item, params: Params, noteDuration: number, rightLastPitch?: Pitch): NoteEvent[];
  /** `answers` are the pitches played, one per expected note, in order. */
  grade(item: Item, answers: readonly Pitch[]): ItemResult;
}

export function notePitch(key: Key, { degree, octave }: PresetNote): Pitch {
  return transposed(pitchOf(key, degree), 12 * octave);
}

/** The pitches the learner must play, in order. */
export function expectedPitches(item: Item): Pitch[] {
  return item.expected.map((note) => notePitch(item.key, note));
}
