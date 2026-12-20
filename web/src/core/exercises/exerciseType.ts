import { pitchOf } from "../key";
import type { Key } from "../key";
import type { PresetNote } from "../labels";
import type { NoteEvent } from "../noteEvent";
import { transposed } from "../pitch";
import type { Pitch } from "../pitch";
import type { RandomSource } from "../randomSource";
import type { ScaleDegree } from "../scaleDegree";

export type ExerciseTypeID = "identify" | "dictation";

export const exerciseTypeIDs: readonly ExerciseTypeID[] = ["identify", "dictation"];

export function isExerciseTypeID(value: unknown): value is ExerciseTypeID {
  return exerciseTypeIDs.includes(value as ExerciseTypeID);
}

/** What the planner decides for an item: its key, the random source and how likely each degree is. */
export interface GenerationContext {
  key: Key;
  random: RandomSource;
  /** Relative weight per degree; a degree without one weighs 1. */
  degreeWeights: ReadonlyMap<ScaleDegree, number>;
}

/** One generated question of an exercise. */
export interface Item {
  id: string;
  key: Key;
  /** Notes played as part of the question that are not asked for, such as an arpeggio's first notes. */
  given: PresetNote[];
  /** The notes the learner must give, in order. */
  expected: PresetNote[];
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
  /** Shown above the keyboard, such as "Name the note". */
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
  /** The item's notes without the context before them, as the Replay Note button plays them. */
  replayEvents(item: Item, params: Params, noteDuration: number): NoteEvent[];
  /** Played after the answer. */
  feedbackEvents(item: Item, params: Params, noteDuration: number): NoteEvent[];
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
