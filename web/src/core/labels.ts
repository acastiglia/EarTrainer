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

export type DegreePreset = "doMiSol" | "diatonic" | "chromatic";

export const degreePresets: readonly DegreePreset[] = ["doMiSol", "diatonic", "chromatic"];

const presetTitles: Record<DegreePreset, string> = {
  doMiSol: "Do, Mi, Sol",
  diatonic: "Diatonic",
  chromatic: "Chromatic",
};

const presetDegrees: Record<DegreePreset, readonly ScaleDegree[]> = {
  doMiSol: [ScaleDegree.one, ScaleDegree.three, ScaleDegree.five],
  diatonic: diatonicDegrees,
  chromatic: allScaleDegrees,
};

export function isDegreePreset(value: unknown): value is DegreePreset {
  return degreePresets.includes(value as DegreePreset);
}

export function presetTitle(preset: DegreePreset): string {
  return presetTitles[preset];
}

export function degreesOf(preset: DegreePreset): readonly ScaleDegree[] {
  return presetDegrees[preset];
}
