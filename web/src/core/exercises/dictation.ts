import { droneHold } from "../drone";
import { notesIdentity } from "../exercise";
import type { CadenceFrequency } from "../exercise";
import type { KeyContext } from "../keyContext";
import type { KeyboardRange } from "../keyboard";
import type { PresetNote } from "../labels";
import { noteEvent } from "../noteEvent";
import type { NoteEvent } from "../noteEvent";
import type { NoteSet } from "../noteSet";
import { randomElement, weightedElement } from "../randomSource";
import { resolutionPitches } from "../resolution";
import { ScaleDegree } from "../scaleDegree";
import type { ExerciseType, GenerationContext, Item } from "./exerciseType";
import { notePitch } from "./exerciseType";
import { gradeByDegree } from "./gradeByDegree";
import { promptEvents, withDrone } from "./prompt";

export type MelodyShape = "run" | "arch" | "neighbour" | "leapAndReturn" | "chordOutline";

export const melodyShapes: readonly MelodyShape[] = ["run", "arch", "neighbour", "leapAndReturn", "chordOutline"];

/** A one-note melody is naming a note, the exercise the app started with (Identify until 21 Dec 2026). */
export const minDictationLength = 1;
export const maxDictationLength = 6;

export interface DictationParams {
  tones: NoteSet;
  /** Notes in the melody, from `minDictationLength` to `maxDictationLength`. */
  length: number;
  /** From 2 notes, the shapes a melody may take; an empty list allows only runs. Every shape if unset. */
  shapes?: readonly MelodyShape[];
  context: KeyContext;
  cadenceFrequency: CadenceFrequency;
  range: KeyboardRange;
}

const chordDegrees: readonly ScaleDegree[] = [ScaleDegree.one, ScaleDegree.three, ScaleDegree.five];

/** The moves of a melody, each a number of tones up (positive) or down in the pool. */
type Moves = readonly number[];

/**
 * 1 per note of the melody, plus 1 at 6 or more notes in the set, 1 more at 10 or more, and 1 over a drone, capped
 * at 5. Notes, not degrees, are counted, so upper do makes a set harder: it is one more place to hear. At one note
 * this is the difficulty naming a note always had.
 */
export function dictationDifficulty(length: number, noteCount: number, context: KeyContext): number {
  return Math.min(5, length + Number(noteCount >= 6) + Number(noteCount >= 10) + Number(context === "drone"));
}

function repeated(move: number, count: number): number[] {
  return Array.from({ length: count }, () => move);
}

/** Each way a shape can go in a melody of `length` notes from a pool of `size` tones. */
function variants(shape: MelodyShape, length: number, size: number): Moves[] {
  const moveCount = length - 1;
  switch (shape) {
    case "run":
    case "chordOutline":
      return [1, -1].map((direction) => repeated(direction, moveCount));
    case "arch":
      return [[...repeated(1, Math.ceil(moveCount / 2)), ...repeated(-1, Math.floor(moveCount / 2))]];
    case "neighbour":
      return [1, -1].map((direction) => Array.from({ length: moveCount }, (_, index) => (index % 2 === 0 ? direction : -direction)));
    case "leapAndReturn":
      return [1, -1].flatMap((direction) =>
        Array.from({ length: Math.max(0, size - 2) }, (_, extra) => [(extra + 2) * direction, ...repeated(-direction, moveCount - 1)]),
      );
  }
}

/** The positions from `start` by `moves`; a step that would leave the pool turns back. Undefined if the first move doesn't fit. */
function walk(start: number, moves: Moves, size: number): number[] | undefined {
  const positions = [start];
  for (const [index, move] of moves.entries()) {
    const current = positions[index];
    let next = current + move;
    if (next < 0 || next >= size) {
      if (index === 0 || Math.abs(move) !== 1) return undefined;
      next = current - move;
    }
    positions.push(next);
  }
  return positions;
}

function poolOf(tones: NoteSet, shape: MelodyShape): readonly PresetNote[] {
  return shape === "chordOutline" ? tones.notes.filter(({ degree }) => chordDegrees.includes(degree)) : tones.notes;
}

/** Every melody `shape` makes from any start in the set. */
function melodiesInShape(shape: MelodyShape, params: DictationParams): PresetNote[][] {
  const pool = poolOf(params.tones, shape);
  if (pool.length < 2) return [];
  return pool.flatMap((_, start) =>
    variants(shape, params.length, pool.length)
      .map((moves) => walk(start, moves, pool.length))
      .filter((positions): positions is number[] => positions !== undefined)
      .map((positions) => positions.map((position) => pool[position])),
  );
}

const melodyKey = (melody: readonly PresetNote[]): string => melody.map(({ degree, octave }) => `${degree}.${octave}`).join(",");

/**
 * Every distinct melody the allowed shapes make (runs if none fits), each chosen by the mean weight of its notes.
 * Choosing among melodies, not shapes, keeps leaps as likely as steps: with do, mi and sol, every ordered pair of two
 * different notes is equally likely, where choosing a shape first gave "do mi" four times as often as "do sol".
 */
function melodyOf(params: DictationParams, { random, degreeWeights }: GenerationContext): PresetNote[] {
  const byKey = new Map<string, PresetNote[]>();
  for (const shape of allowedShapes(params)) for (const melody of melodiesInShape(shape, params)) byKey.set(melodyKey(melody), melody);
  if (byKey.size === 0) for (const melody of melodiesInShape("run", params)) byKey.set(melodyKey(melody), melody);
  const weightOf = (melody: readonly PresetNote[]): number =>
    melody.reduce((sum, { degree }) => sum + (degreeWeights.get(degree) ?? 1), 0) / melody.length;
  return weightedElement([...byKey.values()], weightOf, random);
}

function allowedShapes({ shapes = melodyShapes }: DictationParams): MelodyShape[] {
  return melodyShapes.filter((shape) => shapes.includes(shape));
}

/**
 * One note: the degree first, by weight, so a degree in two octaves (do in Do, Mi, Sol, Do) is asked no more often
 * than the others, then one of its octaves. These are the random draws naming a note always made, so a seed asks the
 * same notes as it did before one exercise type.
 */
function oneNote({ tones }: DictationParams, { random, degreeWeights }: GenerationContext): PresetNote[] {
  const degree = weightedElement(tones.degrees, (candidate) => degreeWeights.get(candidate) ?? 1, random);
  const note = randomElement(
    tones.notes.filter((candidate) => candidate.degree === degree),
    random,
  );
  return [note];
}

function generate(params: DictationParams, context: GenerationContext): Item {
  const notes = params.length === 1 ? oneNote(params, context) : melodyOf(params, context);
  const expected = notes.map(({ degree, octave }) => ({ degree, octave }));
  return { id: crypto.randomUUID(), key: context.key, given: [], expected };
}

/** One note per `noteDuration`, the last held for 1.5. */
function melodyNotes(item: Item, noteDuration: number): NoteEvent[] {
  const lastIndex = item.expected.length - 1;
  return item.expected.map((note, index) =>
    noteEvent([notePitch(item.key, note)], index * noteDuration, (index === lastIndex ? 1.5 : 1) * noteDuration),
  );
}

/** Each step from a one-note melody's note to do, one `noteDuration` apart, with the last held for two. */
function resolutionNotes(item: Item, noteDuration: number): NoteEvent[] {
  const pitches = item.expected.flatMap((note) => resolutionPitches(notePitch(item.key, note), item.key));
  return pitches.map((pitch, index) => {
    const isLast = index === pitches.length - 1;
    return noteEvent([pitch], index * noteDuration, isLast ? 2 * noteDuration : noteDuration);
  });
}

/** A one-note melody resolves stepwise to do, as naming a note always has; a longer one plays back. */
function feedbackNotes(item: Item, noteDuration: number): NoteEvent[] {
  return item.expected.length === 1 ? resolutionNotes(item, noteDuration) : melodyNotes(item, noteDuration);
}

/**
 * `dictation|<notes>|len3|cadence|every|oneOctave`, with the allowed shapes last when they aren't all five (from 2
 * notes; shapes don't apply to one).
 */
function identity(params: DictationParams): string {
  const { tones, length, context, cadenceFrequency, range } = params;
  const allowed = allowedShapes(params);
  const shapeParts = length === 1 || allowed.length === melodyShapes.length ? [] : [allowed.join("+")];
  return [
    "dictation",
    notesIdentity(tones),
    `len${length}`,
    context,
    cadenceFrequency,
    range,
    ...shapeParts,
  ].join("|");
}

/**
 * A melody of 1 to 6 notes after a cadence or over a drone, played back note by note, each by its degree in any
 * octave. The one exercise type for now; see the curriculum proposal's "One exercise type".
 */
export const dictation: ExerciseType<DictationParams> = {
  id: "dictation",
  instruction: ({ length }) => (length === 1 ? "Play the note" : `Play the ${length} notes`),
  identity,
  defaultDifficulty: ({ length, tones, context }) => dictationDifficulty(length, tones.notes.length, context),
  degrees: ({ tones }) => tones.degrees,
  generate,
  promptEvents: (item, { context }, options) => promptEvents(item.key, context, melodyNotes(item, options.noteDuration), options),
  replayEvents: (item, { context }, noteDuration) => withDrone(item.key, context, melodyNotes(item, noteDuration), droneHold),
  feedbackEvents: (item, { context }, noteDuration) => withDrone(item.key, context, feedbackNotes(item, noteDuration), 0),
  grade: gradeByDegree,
};
