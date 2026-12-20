import { droneHold } from "../drone";
import { exerciseIdentity } from "../exercise";
import type { CadenceFrequency } from "../exercise";
import { degreeOf } from "../key";
import type { KeyContext } from "../keyContext";
import type { KeyboardRange } from "../keyboard";
import { noteEvent } from "../noteEvent";
import type { NoteEvent } from "../noteEvent";
import type { NoteSet } from "../noteSet";
import type { Pitch } from "../pitch";
import { randomElement } from "../randomSource";
import type { RandomSource } from "../randomSource";
import { resolutionPitches } from "../resolution";
import type { ScaleDegree } from "../scaleDegree";
import type { ExerciseType, GenerationContext, Item, ItemResult } from "./exerciseType";
import { notePitch } from "./exerciseType";
import { promptEvents, withDrone } from "./prompt";

export interface IdentifyParams {
  tones: NoteSet;
  context: KeyContext;
  cadenceFrequency: CadenceFrequency;
  /** The range the asked notes come from. */
  range: KeyboardRange;
}

/**
 * 1, plus 1 at 6 or more notes, 1 more at 10 or more, and 1 over a drone. Notes, not degrees, are
 * counted, so upper do makes a set harder: it is one more place to hear.
 */
export function identifyDifficulty(noteCount: number, context: KeyContext): number {
  return 1 + Number(noteCount >= 6) + Number(noteCount >= 10) + Number(context === "drone");
}

function weightedDegree(degrees: readonly ScaleDegree[], weights: ReadonlyMap<ScaleDegree, number>, random: RandomSource): ScaleDegree {
  const weightOf = (degree: ScaleDegree): number => weights.get(degree) ?? 1;
  const total = degrees.reduce((sum: number, degree) => sum + weightOf(degree), 0);
  let pick = random() * total;
  for (const degree of degrees) {
    if (pick < weightOf(degree)) return degree;
    pick -= weightOf(degree);
  }
  return degrees[degrees.length - 1];
}

function generate({ tones }: IdentifyParams, { key, random, degreeWeights }: GenerationContext): Item {
  // Pick the degree first so a degree in two octaves (do in Do, Mi, Sol, Do) is asked
  // no more often than the others, then pick one of its octaves.
  const degree = weightedDegree(tones.degrees, degreeWeights, random);
  const note = randomElement(
    tones.notes.filter((candidate) => candidate.degree === degree),
    random,
  );
  return { id: crypto.randomUUID(), key, given: [], expected: [{ degree: note.degree, octave: note.octave }] };
}

function targetNotes(item: Item, noteDuration: number): NoteEvent[] {
  return item.expected.map((note) => noteEvent([notePitch(item.key, note)], 0, 1.5 * noteDuration));
}

/** Each step from the target to do, one `noteDuration` apart, with the last held for two. */
function resolutionNotes(item: Item, noteDuration: number): NoteEvent[] {
  const pitches = item.expected.flatMap((note) => resolutionPitches(notePitch(item.key, note), item.key));
  return pitches.map((pitch, index) => {
    const isLast = index === pitches.length - 1;
    return noteEvent([pitch], index * noteDuration, isLast ? 2 * noteDuration : noteDuration);
  });
}

/** One tone after a cadence or over a drone, named by its degree in any octave. */
export const identify: ExerciseType<IdentifyParams> = {
  id: "identify",
  instruction: () => "Name the note",
  identity: ({ tones, context, cadenceFrequency, range }) => exerciseIdentity(tones, context, cadenceFrequency, range),
  defaultDifficulty: ({ tones, context }) => identifyDifficulty(tones.notes.length, context),
  degrees: ({ tones }) => tones.degrees,
  generate,
  promptEvents: (item, { context }, options) => promptEvents(item.key, context, targetNotes(item, options.noteDuration), options),
  replayEvents: (item, { context }, noteDuration) => withDrone(item.key, context, targetNotes(item, noteDuration), droneHold),
  feedbackEvents: (item, { context }, noteDuration) => withDrone(item.key, context, resolutionNotes(item, noteDuration), 0),
  grade: gradeByDegree,
};

/** Each answer is right if it has the expected note's degree, in any octave. */
function gradeByDegree(item: Item, answers: readonly Pitch[]): ItemResult {
  if (answers.length !== item.expected.length) throw new Error(`Expected ${item.expected.length} answers, got ${answers.length}`);
  const notes = item.expected.map(({ degree }, index) => {
    const answered = degreeOf(item.key, answers[index]);
    return { expected: degree, answered, correct: answered === degree };
  });
  return { correct: notes.every(({ correct }) => correct), notes };
}
