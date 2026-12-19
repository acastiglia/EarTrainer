import { keyboardRange } from "../core";
import type { Pitch } from "../core";

const blackPitchClasses = new Set([1, 3, 6, 8, 10]);

const allPitches: Pitch[] = Array.from(
  { length: keyboardRange.highest - keyboardRange.lowest + 1 },
  (_, index) => keyboardRange.lowest + index,
);

export const whitePitches = allPitches.filter((pitch) => !blackPitchClasses.has(pitch % 12));
export const blackPitches = allPitches.filter((pitch) => blackPitchClasses.has(pitch % 12));

export const blackKeyWidthRatio = 0.6;
export const blackKeyHeightRatio = 0.6;

export function whiteKeyWidth(keyboardWidth: number): number {
  return keyboardWidth / whitePitches.length;
}

export function blackKeyX(pitch: Pitch, whiteWidth: number): number {
  const whitesToTheLeft = whitePitches.filter((white) => white < pitch).length;
  return whitesToTheLeft * whiteWidth - whiteWidth * blackKeyWidthRatio / 2;
}

export function labelSize(whiteWidth: number): number {
  return Math.min(Math.max(whiteWidth * 0.28, 12), 22);
}
