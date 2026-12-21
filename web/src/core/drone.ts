import { Key, tonicPitch } from "./key";
import { NoteEvent, noteEvent } from "./noteEvent";
import type { Pitch } from "./pitch";

export const droneHold = 6;

/** The drone's level, as a note event's. */
export const droneLevel = 0.35;

/** Do and the sol below it, an octave and a fourth below the key's tonic. */
export function dronePitches(key: Key): Pitch[] {
  const tonic = tonicPitch(key);
  return [tonic - 12, tonic - 5];
}

/**
 * The drone as a sustained note event. In the web app the drone of a question sounds on its own (`Player.startDrone`),
 * so these events describe what is heard, for the fixtures and the native app, and the session leaves them out.
 */
export function droneEvents(key: Key, start: number, duration: number): NoteEvent[] {
  return [noteEvent(dronePitches(key), start, duration, droneLevel, true)];
}
