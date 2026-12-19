import { PresetNote } from "./labels";
import { ScaleDegree, allScaleDegrees, diatonicDegrees } from "./scaleDegree";

/** The notes an exercise asks for, sorted by pitch above the tonic and without duplicates. */
export interface NoteSet {
  readonly id: string;
  readonly title: string;
  readonly notes: readonly PresetNote[];
  /** The distinct scale degrees of `notes`, in ascending order. */
  readonly degrees: readonly ScaleDegree[];
}

const semitonesAboveTonic = ({ degree, octave }: PresetNote): number => octave * 12 + degree;

/** Undefined unless the notes cover at least two distinct degrees, all in octave 0 or 1. */
export function makeNoteSet(id: string, title: string, notes: readonly PresetNote[]): NoteSet | undefined {
  if (!notes.every(({ octave }) => octave === 0 || octave === 1)) return undefined;
  const degrees = [...new Set(notes.map(({ degree }) => degree))].sort((a, b) => a - b);
  if (degrees.length < 2) return undefined;
  const pitches = [...new Set(notes.map(semitonesAboveTonic))].sort((a, b) => a - b);
  const sorted = pitches.map((semitones) => ({ degree: (semitones % 12) as ScaleDegree, octave: Math.floor(semitones / 12) }));
  return { id, title, notes: sorted, degrees };
}

function builtIn(id: string, title: string, notes: readonly PresetNote[]): NoteSet {
  return makeNoteSet(id, title, notes)!;
}

const inOctaveZero = (degrees: readonly ScaleDegree[]): PresetNote[] => degrees.map((degree) => ({ degree, octave: 0 }));

/** The note sets that come with the app, in the order pickers list them. */
export const builtInNoteSets: readonly NoteSet[] = [
  builtIn("doMiSol", "Do, Mi, Sol", inOctaveZero([ScaleDegree.one, ScaleDegree.three, ScaleDegree.five])),
  builtIn("doMiSolDo", "Do, Mi, Sol, Do", [
    ...inOctaveZero([ScaleDegree.one, ScaleDegree.three, ScaleDegree.five]),
    { degree: ScaleDegree.one, octave: 1 },
  ]),
  builtIn(
    "doMiSolFaTi",
    "Do, Mi, Sol + Fa, Ti",
    inOctaveZero([ScaleDegree.one, ScaleDegree.three, ScaleDegree.four, ScaleDegree.five, ScaleDegree.seven]),
  ),
  builtIn("doReMiFa", "Do, Re, Mi, Fa", inOctaveZero([ScaleDegree.one, ScaleDegree.two, ScaleDegree.three, ScaleDegree.four])),
  builtIn("solLaTiDo", "Sol, La, Ti, Do", inOctaveZero([ScaleDegree.one, ScaleDegree.five, ScaleDegree.six, ScaleDegree.seven])),
  builtIn("diatonic", "Diatonic", inOctaveZero(diatonicDegrees)),
  builtIn("chromatic", "Chromatic", inOctaveZero(allScaleDegrees)),
];

export const defaultNoteSet: NoteSet = builtInNoteSets[0];

export function builtInNoteSet(id: string): NoteSet | undefined {
  return builtInNoteSets.find((noteSet) => noteSet.id === id);
}
