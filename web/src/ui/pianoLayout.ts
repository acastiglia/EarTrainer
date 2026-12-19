import { isBlackKey } from "../core";
import type { Pitch, PitchRange } from "../core";

export const blackKeyWidthRatio = 0.6;
export const blackKeyHeightRatio = 0.6;

function allPitches({ lowest, highest }: PitchRange): Pitch[] {
  return Array.from({ length: highest - lowest + 1 }, (_, index) => lowest + index);
}

export function whitePitches(range: PitchRange): Pitch[] {
  return allPitches(range).filter((pitch) => !isBlackKey(pitch));
}

export function blackPitches(range: PitchRange): Pitch[] {
  return allPitches(range).filter(isBlackKey);
}

export function whiteKeyWidth(keyboardWidth: number, range: PitchRange): number {
  return keyboardWidth / whitePitches(range).length;
}

export function blackKeyX(pitch: Pitch, whiteWidth: number, range: PitchRange): number {
  const whitesToTheLeft = whitePitches(range).filter((white) => white < pitch).length;
  return whitesToTheLeft * whiteWidth - whiteWidth * blackKeyWidthRatio / 2;
}

export function labelSize(whiteWidth: number, lineCount = 1): number {
  const size = Math.min(Math.max(whiteWidth * 0.28, 12), 22);
  return lineCount > 1 ? size * 0.75 : size;
}

export function visibleKeyFor(pitch: Pitch, range: PitchRange): Pitch | undefined {
  const pitches = allPitches(range);
  if (pitches.includes(pitch)) return pitch;
  return pitches.find((candidate) => (candidate - pitch) % 12 === 0);
}
