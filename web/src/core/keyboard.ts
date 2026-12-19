import { Pitch, pitchClass } from "./pitch";
import { Key, tonicPitch } from "./key";

export type KeyboardRange = "oneOctave" | "twoOctaves";

export const keyboardRanges: readonly KeyboardRange[] = ["oneOctave", "twoOctaves"];

const rangeTitles: Record<KeyboardRange, string> = {
  oneOctave: "One octave",
  twoOctaves: "Two octaves",
};

export interface PitchRange {
  lowest: Pitch;
  highest: Pitch;
}

/** C4–C6: the keyboard's range before it is given a key. Practice uses `keyboardPitches`, which follows the key. */
export const initialKeyboardRange: Readonly<PitchRange> = { lowest: 60, highest: 84 };

const blackPitchClasses = new Set([1, 3, 6, 8, 10]);

export function isKeyboardRange(value: unknown): value is KeyboardRange {
  return keyboardRanges.includes(value as KeyboardRange);
}

export function keyboardRangeTitle(range: KeyboardRange): string {
  return rangeTitles[range];
}

export function isBlackKey(pitch: Pitch): boolean {
  return blackPitchClasses.has(pitchClass(pitch));
}

export function keyboardContains(midi: number): boolean {
  return midi >= initialKeyboardRange.lowest && midi <= initialKeyboardRange.highest;
}

/** From the tonic up one or two octaves, widened to white keys at each end. */
export function keyboardPitches(range: KeyboardRange, key: Key): PitchRange {
  const tonic = tonicPitch(key);
  const top = tonic + (range === "twoOctaves" ? 24 : 12);
  return {
    lowest: isBlackKey(tonic) ? tonic - 1 : tonic,
    highest: isBlackKey(top) ? top + 1 : top,
  };
}
