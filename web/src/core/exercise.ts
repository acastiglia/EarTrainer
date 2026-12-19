import { KeyContext } from "./keyContext";
import { KeyboardRange } from "./keyboard";
import { NoteSet } from "./noteSet";

/** How often the key context plays before a question. */
export type CadenceFrequency = "every";

export const cadenceFrequencies: readonly CadenceFrequency[] = ["every"];

/**
 * What the session history compares by: the notes and everything that changes how hard they are to hear,
 * for example `0.0,4.0,7.0|cadence|every|oneOctave`. Sets with the same notes give the same identity.
 */
export function exerciseIdentity(
  noteSet: NoteSet,
  context: KeyContext,
  cadenceFrequency: CadenceFrequency,
  targetRange: KeyboardRange,
): string {
  const notes = noteSet.notes.map(({ degree, octave }) => `${degree}.${octave}`).join(",");
  return [notes, context, cadenceFrequency, targetRange].join("|");
}
