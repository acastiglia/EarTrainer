import { droneHold } from "../drone";
import { notesIdentity } from "../exercise";
import type { CadenceFrequency } from "../exercise";
import type { ContextChoice, KeyContext } from "../keyContext";
import type { KeyboardRange } from "../keyboard";
import type { PresetNote } from "../labels";
import { noteEvent } from "../noteEvent";
import type { NoteEvent } from "../noteEvent";
import type { NoteSet } from "../noteSet";
import type { Pitch } from "../pitch";
import { randomElement, weightedElement } from "../randomSource";
import { resolutionPitches } from "../resolution";
import type { ExerciseType, GenerationContext, Item } from "./exerciseType";
import { heardNotes, notePitch } from "./exerciseType";
import { gradeByDegree } from "./gradeByDegree";
import { degreeFactors, drawMelody, melodyRule } from "./melody";
import { promptEvents, withDrone } from "./prompt";

/** A one-note melody is naming a note, the exercise the app started with (Identify until 21 Dec 2026). */
export const minDictationLength = 1;
export const maxDictationLength = 6;

export interface DictationParams {
  tones: NoteSet;
  /** Notes in the melody, from `minDictationLength` to `maxDictationLength`. */
  length: number;
  /**
   * From 2 notes, the widest interval between two notes in a row, in semitones, below `melodyRule.maxInterval` (an
   * octave), which applies if unset.
   */
  maxInterval?: number;
  /**
   * From 2 notes, how many notes are missing for the learner to fill in, the rest played and shown; fewer than
   * `length`. Every note is missing if unset, plain dictation.
   */
  missing?: number;
  /**
   * With notes filled in, whether the given notes are named in their slots from the start rather than shown as ♪
   * until the answer; off if unset. Naming them makes the exercise one easier.
   */
  nameGiven?: boolean;
  /**
   * Whether the feedback walks from the melody's last note to do, which teaches where a note leads. On if unset;
   * off makes the exercise one harder.
   */
  resolve?: boolean;
  context: KeyContext;
  cadenceFrequency: CadenceFrequency;
  range: KeyboardRange;
}

/**
 * 1 per note of the melody, plus 1 at 6 or more notes in the set, 1 more at 10 or more, 1 over a drone and 1 without
 * the resolution to do, capped at 5. Notes, not degrees, are counted, so upper do makes a set harder: it is one more
 * place to hear. At one note, resolving, this is the difficulty naming a note always had.
 *
 * With notes filled in, 1 per missing note, plus 1 for hearing them within a melody whose other notes aren't named,
 * plus the same extras, always easier than the whole melody.
 */
export function dictationDifficulty(length: number, noteCount: number, context: KeyContext, resolve = true, missing?: number, nameGiven = false): number {
  const extra = Number(noteCount >= 6) + Number(noteCount >= 10) + Number(context === "drone") + Number(!resolve);
  const full = Math.min(5, length + extra);
  if (missing === undefined) return full;
  return Math.max(1, Math.min(full - 1, missing + (nameGiven ? 0 : 1) + extra));
}

/** How many notes the learner fills in when some are filled in for them; undefined for plain dictation. */
export function missingCount({ length, missing }: DictationParams): number | undefined {
  return missing !== undefined && Number.isInteger(missing) && missing >= 1 && missing < length ? missing : undefined;
}

/** Whether the given notes of a melody with notes filled in are named before the answer. */
export function namesGiven(params: DictationParams): boolean {
  return missingCount(params) !== undefined && params.nameGiven === true;
}

/** Whether the feedback resolves to do; on unless turned off. */
export function resolves(params: DictationParams): boolean {
  return params.resolve ?? true;
}



/**
 * A melody of the set's tones, any series of them, weighted by how melodies move (see `melodyRule`): steps most, then
 * repeated notes and small leaps, big leaps rarely, and after a leap a turn back. On top of that each degree is
 * weighted so it comes up in proportion to its base weight (see `degreeFactors`), and a melody starting on the degree
 * just asked by the repeat weight to the power of the run so far, as a repeated note between questions is. Notes
 * repeated within a melody are part of the melody, not repeats between questions.
 */
function melodyOf(params: DictationParams, { random, degreeWeights, baseDegreeWeights, repeat }: GenerationContext): PresetNote[] {
  const model = { pool: params.tones.notes, length: params.length, maxInterval: maxIntervalOf(params) };
  const base = baseDegreeWeights ?? degreeWeights;
  const factor = degreeFactors(model, new Map(params.tones.degrees.map((degree) => [degree, base.get(degree) ?? 1])));
  const startWeight = Math.pow(repeat?.weight ?? 1, repeat?.run ?? 1);
  const start = model.pool.map(({ degree }) => (repeat?.previous !== undefined && degree === repeat.previous ? startWeight : 1));
  const even = model.pool.map(() => 1);
  return drawMelody(model, start, factor, random) ?? drawMelody(model, even, factor, random) ?? drawMelody(model, even, even, random)!;
}

/** The widest interval between two notes in a row of the exercise's melodies, in semitones. */
export function maxIntervalOf({ maxInterval }: DictationParams): number {
  return Math.min(maxInterval ?? melodyRule.maxInterval, melodyRule.maxInterval);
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
  const notes = (params.length === 1 ? oneNote(params, context) : melodyOf(params, context)).map(({ degree, octave }) => ({ degree, octave }));
  const missing = missingCount(params);
  if (missing === undefined) return { id: crypto.randomUUID(), key: context.key, given: [], expected: notes };
  const blanks = blanksOf(notes, missing, context);
  const given = notes.filter((_, index) => !blanks.includes(index));
  return { id: crypto.randomUUID(), key: context.key, given, expected: blanks.map((index) => notes[index]), melody: notes, blanks };
}

/**
 * `count` positions of `notes` to leave blank, in order: drawn one by one without repeats, each weighted by its
 * degree's base weight, so a blank falls on a new or weak note more often.
 */
function blanksOf(notes: readonly PresetNote[], count: number, { random, degreeWeights, baseDegreeWeights }: GenerationContext): number[] {
  const weights = baseDegreeWeights ?? degreeWeights;
  const open = notes.map((_, index) => index);
  const blanks: number[] = [];
  for (let drawn = 0; drawn < count; drawn++) {
    const weightOf = (index: number) => weights.get(notes[index].degree) ?? 1;
    const anyWeight = open.some((index) => weightOf(index) > 0);
    const index = weightedElement(open, anyWeight ? weightOf : () => 1, random);
    blanks.push(index);
    open.splice(open.indexOf(index), 1);
  }
  return blanks.sort((a, b) => a - b);
}

/** One note per `noteDuration`, the last held for 1.5. */
function melodyNotes(item: Item, noteDuration: number): NoteEvent[] {
  const notes = heardNotes(item);
  const lastIndex = notes.length - 1;
  return notes.map((note, index) =>
    noteEvent([notePitch(item.key, note)], index * noteDuration, (index === lastIndex ? 1.5 : 1) * noteDuration),
  );
}

/** The steps from `pitch` to do, without `pitch` itself; none from do. */
function stepsToDo(pitch: Pitch, key: Item["key"]): Pitch[] {
  return resolutionPitches(pitch, key).slice(1);
}

/**
 * After a wrong answer, the right melody; then, when resolving, the steps from the last note heard to do: the right
 * melody's after a wrong answer, `rightLastPitch` after a right one. One note per `noteDuration`, the last held for
 * 2 when resolving, else 1.5. Nothing after a right answer that doesn't resolve or that ends on do.
 */
function feedbackNotes(item: Item, params: DictationParams, noteDuration: number, rightLastPitch?: Pitch): NoteEvent[] {
  const melody = rightLastPitch === undefined ? heardNotes(item).map((note) => notePitch(item.key, note)) : [];
  const last = rightLastPitch ?? melody.at(-1)!;
  const pitches = [...melody, ...(resolves(params) ? stepsToDo(last, item.key) : [])];
  const lastHold = resolves(params) ? 2 : 1.5;
  return pitches.map((pitch, index) =>
    noteEvent([pitch], index * noteDuration, (index === pitches.length - 1 ? lastHold : 1) * noteDuration),
  );
}

/**
 * `dictation|<notes>|len3|cadence|every|oneOctave`, with `leap7` when melodies of 2 or more notes leap at most 7
 * semitones, narrower than an octave, `fill1` when one note is missing and the rest filled in,
 * followed by `named` when the given notes are named, then `noResolve` without the resolution to do.
 */
function identity(params: DictationParams): string {
  const { tones, length, context, cadenceFrequency, range } = params;
  const maxInterval = maxIntervalOf(params);
  const missing = missingCount(params);
  const shapeParts = [
    ...(length === 1 || maxInterval >= melodyRule.maxInterval ? [] : [`leap${maxInterval}`]),
    ...(missing === undefined ? [] : [`fill${missing}`]),
    ...(namesGiven(params) ? ["named"] : []),
  ];
  return [
    "dictation",
    notesIdentity(tones),
    `len${length}`,
    context,
    cadenceFrequency,
    range,
    ...shapeParts,
    ...(resolves(params) ? [] : ["noResolve"]),
  ].join("|");
}

/**
 * A dictation identity with its context part (`cadence` or `drone`) replaced by `context`: with "random", the identity
 * of a free practice session whose blocks drew their context, so its sessions compare with each other and the session
 * isn't split each time the context changes.
 */
export function identityWithContext(identity: string, context: ContextChoice): string {
  const parts = identity.split("|");
  parts[3] = context;
  return parts.join("|");
}

/**
 * A melody of 1 to 6 notes after a cadence or over a drone, played back note by note, each by its degree in any
 * octave. The one exercise type for now; see the curriculum proposal's "One exercise type".
 */
export const dictation: ExerciseType<DictationParams> = {
  id: "dictation",
  instruction: (params) => {
    const missing = missingCount(params);
    if (missing !== undefined) return missing === 1 ? "Fill in the missing note" : `Fill in the ${missing} missing notes`;
    return params.length === 1 ? "Play the note" : `Play the ${params.length} notes`;
  },
  identity,
  defaultDifficulty: (params) =>
    dictationDifficulty(params.length, params.tones.notes.length, params.context, resolves(params), missingCount(params), namesGiven(params)),
  degrees: ({ tones }) => tones.degrees,
  generate,
  promptEvents: (item, { context }, options) => promptEvents(item.key, context, melodyNotes(item, options.noteDuration), options),
  replayEvents: (item, { context }, noteDuration) => withDrone(item.key, context, melodyNotes(item, noteDuration), droneHold),
  feedbackEvents: (item, params, noteDuration, rightLastPitch) => {
    const notes = feedbackNotes(item, params, noteDuration, rightLastPitch);
    return notes.length === 0 ? [] : withDrone(item.key, params.context, notes, 0);
  },
  grade: gradeByDegree,
};

