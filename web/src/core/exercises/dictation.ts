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
import { ScaleDegree } from "../scaleDegree";
import type { ExerciseType, GenerationContext, Item } from "./exerciseType";
import { notePitch } from "./exerciseType";
import { gradeByDegree } from "./gradeByDegree";
import { promptEvents, withDrone } from "./prompt";

export type MelodyShape = "run" | "arch" | "neighbour" | "leapAndReturn" | "chordOutline";

export const melodyShapes: readonly MelodyShape[] = ["run", "arch", "neighbour", "leapAndReturn", "chordOutline"];

export const minDictationLength = 2;
export const maxDictationLength = 6;

export interface DictationParams {
  tones: NoteSet;
  /** Notes in the melody, from `minDictationLength` to `maxDictationLength`. */
  length: number;
  /** The shapes a melody may take; an empty list allows only runs. */
  shapes: readonly MelodyShape[];
  /** With "do", melodies start on the set's lowest do if it has one. */
  startOn: "do" | "any";
  context: KeyContext;
  cadenceFrequency: CadenceFrequency;
  range: KeyboardRange;
}

const chordDegrees: readonly ScaleDegree[] = [ScaleDegree.one, ScaleDegree.three, ScaleDegree.five];

/** The moves of a melody, each a number of tones up (positive) or down in the pool. */
type Moves = readonly number[];

/** 1 per note of the melody, plus 1 at 5 or more notes in the set, capped at 5. */
export function dictationDifficulty(length: number, noteCount: number): number {
  return Math.min(5, length + Number(noteCount >= 5));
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

function startPositions(pool: readonly PresetNote[], startOn: DictationParams["startOn"]): number[] {
  const lowestDo = pool.findIndex(({ degree }) => degree === ScaleDegree.one);
  if (startOn === "do" && lowestDo >= 0) return [lowestDo];
  return pool.map((_, position) => position);
}

function melodyInShape(shape: MelodyShape, params: DictationParams, { random, degreeWeights }: GenerationContext): PresetNote[] | undefined {
  const pool = poolOf(params.tones, shape);
  if (pool.length < 2) return undefined;
  const weightOf = (position: number): number => degreeWeights.get(pool[position].degree) ?? 1;
  const walksFrom = (start: number): number[][] =>
    variants(shape, params.length, pool.length)
      .map((moves) => walk(start, moves, pool.length))
      .filter((positions): positions is number[] => positions !== undefined);
  const starts = startPositions(pool, params.startOn).filter((start) => walksFrom(start).length > 0);
  if (starts.length === 0) return undefined;
  const start = weightedElement(starts, weightOf, random);
  const positions = weightedElement(walksFrom(start), ([, second]) => weightOf(second), random);
  return positions.map((position) => pool[position]);
}

/** A shape chosen uniformly from those allowed that fit the set; a run if none does, which always fits. */
function melodyOf(params: DictationParams, context: GenerationContext): PresetNote[] {
  const untried = melodyShapes.filter((shape) => params.shapes.includes(shape));
  while (untried.length > 0) {
    const shape = randomElement(untried, context.random);
    untried.splice(untried.indexOf(shape), 1);
    const melody = melodyInShape(shape, params, context);
    if (melody) return melody;
  }
  return melodyInShape("run", params, context)!;
}

function generate(params: DictationParams, context: GenerationContext): Item {
  const expected = melodyOf(params, context).map(({ degree, octave }) => ({ degree, octave }));
  return { id: crypto.randomUUID(), key: context.key, given: [], expected };
}

/** One note per `noteDuration`, the last held for 1.5. */
function melodyNotes(item: Item, noteDuration: number): NoteEvent[] {
  const lastIndex = item.expected.length - 1;
  return item.expected.map((note, index) =>
    noteEvent([notePitch(item.key, note)], index * noteDuration, (index === lastIndex ? 1.5 : 1) * noteDuration),
  );
}

function identity({ tones, length, shapes, startOn, context, cadenceFrequency, range }: DictationParams): string {
  const allowed = melodyShapes.filter((shape) => shapes.includes(shape));
  const shapeParts = allowed.length === melodyShapes.length ? [] : [allowed.join("+")];
  return [
    "dictation",
    notesIdentity(tones),
    `len${length}`,
    `start${startOn === "do" ? "Do" : "Any"}`,
    context,
    cadenceFrequency,
    range,
    ...shapeParts,
  ].join("|");
}

/** A short melody after a cadence or over a drone, written down note by note, each by its degree in any octave. */
export const dictation: ExerciseType<DictationParams> = {
  id: "dictation",
  instruction: ({ length }) => `Write down the ${length}-note melody`,
  identity,
  defaultDifficulty: ({ length, tones }) => dictationDifficulty(length, tones.notes.length),
  degrees: ({ tones }) => tones.degrees,
  generate,
  promptEvents: (item, { context }, options) => promptEvents(item.key, context, melodyNotes(item, options.noteDuration), options),
  replayEvents: (item, { context }, noteDuration) => withDrone(item.key, context, melodyNotes(item, noteDuration), droneHold),
  feedbackEvents: (item, { context }, noteDuration) => withDrone(item.key, context, melodyNotes(item, noteDuration), 0),
  grade: gradeByDegree,
};
