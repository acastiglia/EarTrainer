export type ScaleDegree = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11;

export const ScaleDegree = {
  one: 0,
  flatTwo: 1,
  two: 2,
  flatThree: 3,
  three: 4,
  four: 5,
  sharpFour: 6,
  five: 7,
  flatSix: 8,
  six: 9,
  flatSeven: 10,
  seven: 11,
} as const;

export const allScaleDegrees: readonly ScaleDegree[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export const diatonicDegrees: readonly ScaleDegree[] = [0, 2, 4, 5, 7, 9, 11];

const solfegeNames = ["do", "ra", "re", "me", "mi", "fa", "fi", "sol", "le", "la", "te", "ti"];
const numberNames = ["1", "♭2", "2", "♭3", "3", "4", "♯4", "5", "♭6", "6", "♭7", "7"];

export function isScaleDegree(value: unknown): value is ScaleDegree {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 11;
}

export function isDiatonic(degree: ScaleDegree): boolean {
  return diatonicDegrees.includes(degree);
}

export function solfege(degree: ScaleDegree): string {
  return solfegeNames[degree];
}

export function degreeNumber(degree: ScaleDegree): string {
  return numberNames[degree];
}
