import { Key, noteName } from "./key";
import { ScaleDegree, allScaleDegrees, degreeNumber, diatonicDegrees, solfege } from "./scaleDegree";

export type DegreeLabelStyle = "solfege" | "number" | "noteName";

export const degreeLabelStyles: readonly DegreeLabelStyle[] = ["solfege", "number", "noteName"];

const styleTitles: Record<DegreeLabelStyle, string> = {
  solfege: "Solfège",
  number: "Numbers",
  noteName: "Note names",
};

export function isDegreeLabelStyle(value: unknown): value is DegreeLabelStyle {
  return degreeLabelStyles.includes(value as DegreeLabelStyle);
}

export function labelStyleTitle(style: DegreeLabelStyle): string {
  return styleTitles[style];
}

export function degreeLabel(style: DegreeLabelStyle, degree: ScaleDegree, key: Key): string {
  switch (style) {
    case "solfege":
      return solfege(degree);
    case "number":
      return degreeNumber(degree);
    case "noteName":
      return noteName(key, degree);
  }
}

export type DegreePreset = "doMiSol" | "doMiSolDo" | "doReMiFa" | "solLaTiDo" | "diatonic" | "chromatic";

export const degreePresets: readonly DegreePreset[] = ["doMiSol", "doMiSolDo", "doReMiFa", "solLaTiDo", "diatonic", "chromatic"];

const presetTitles: Record<DegreePreset, string> = {
  doMiSol: "Do, Mi, Sol",
  doMiSolDo: "Do, Mi, Sol, Do",
  doReMiFa: "Do, Re, Mi, Fa",
  solLaTiDo: "Sol, La, Ti, Do",
  diatonic: "Diatonic",
  chromatic: "Chromatic",
};

const presetDegrees: Record<DegreePreset, readonly ScaleDegree[]> = {
  doMiSol: [ScaleDegree.one, ScaleDegree.three, ScaleDegree.five],
  doMiSolDo: [ScaleDegree.one, ScaleDegree.three, ScaleDegree.five],
  doReMiFa: [ScaleDegree.one, ScaleDegree.two, ScaleDegree.three, ScaleDegree.four],
  solLaTiDo: [ScaleDegree.one, ScaleDegree.five, ScaleDegree.six, ScaleDegree.seven],
  diatonic: diatonicDegrees,
  chromatic: allScaleDegrees,
};

export function isDegreePreset(value: unknown): value is DegreePreset {
  return degreePresets.includes(value as DegreePreset);
}

export function presetTitle(preset: DegreePreset): string {
  return presetTitles[preset];
}

/** The distinct scale degrees a preset covers. */
export function degreesOf(preset: DegreePreset): readonly ScaleDegree[] {
  return presetDegrees[preset];
}

/** A note a preset can ask: a scale degree, `octave` octaves above the tonic's octave. */
export interface PresetNote {
  degree: ScaleDegree;
  octave: number;
}

/** The notes questions are drawn from. */
export function notesOf(preset: DegreePreset): readonly PresetNote[] {
  const notes = presetDegrees[preset].map((degree) => ({ degree, octave: 0 }));
  return preset === "doMiSolDo" ? [...notes, { degree: ScaleDegree.one, octave: 1 }] : notes;
}
