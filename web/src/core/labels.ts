import { Key, noteName } from "./key";
import { ScaleDegree, degreeNumber, solfege } from "./scaleDegree";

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

/** A note an exercise can ask: a scale degree, `octave` octaves above the tonic's octave. */
export interface PresetNote {
  degree: ScaleDegree;
  octave: number;
}
