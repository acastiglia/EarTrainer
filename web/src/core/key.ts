import { Pitch, transposed } from "./pitch";
import { ScaleDegree } from "./scaleDegree";

export type Key = number;

export const allKeys: readonly Key[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const naturalPitchClasses = [0, 2, 4, 5, 7, 9, 11];
const letters = ["C", "D", "E", "F", "G", "A", "B"];
const letterSteps = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
const accidentals: Record<number, string> = { 1: "♯", 2: "𝄪", [-1]: "♭", [-2]: "𝄫" };

export function keyName(key: Key): string {
  return `${noteName(key, ScaleDegree.one)} major`;
}

export function tonicPitch(key: Key): Pitch {
  return 60 + key;
}

export function degreeOf(key: Key, pitch: Pitch): ScaleDegree {
  return ((((pitch - key) % 12) + 12) % 12) as ScaleDegree;
}

export function pitchOf(key: Key, degree: ScaleDegree): Pitch {
  return transposed(tonicPitch(key), degree);
}

export function noteName(key: Key, degree: ScaleDegree): string {
  const letterIndex = (letterSteps[key] + letterSteps[degree]) % 7;
  const pitchClass = (key + degree) % 12;
  const offset = ((pitchClass - naturalPitchClasses[letterIndex] + 18) % 12) - 6;
  return letters[letterIndex] + (accidentals[offset] ?? "");
}
