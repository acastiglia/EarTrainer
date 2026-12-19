import { Key, tonicPitch } from "./key";
import { NoteEvent, noteEvent } from "./noteEvent";

export const droneHold = 6;

export function droneEvents(key: Key, start: number, duration: number): NoteEvent[] {
  const tonic = tonicPitch(key);
  return [noteEvent([tonic - 12, tonic - 5], start, duration, 0.35, true)];
}
