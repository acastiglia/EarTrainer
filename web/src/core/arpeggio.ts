import { Key, tonicPitch } from "./key";
import { NoteEvent, noteEvent } from "./noteEvent";

const offsets = [0, 4, 7, 12];

/**
 * The I arpeggio in `key`, rising from the tonic: do, mi, sol and the do above, one note per
 * `noteDuration`, with the top do held for two.
 */
export function arpeggioEvents(key: Key, noteDuration: number): NoteEvent[] {
  const tonic = tonicPitch(key);
  return offsets.map((offset, index) =>
    noteEvent([tonic + offset], index * noteDuration, index === offsets.length - 1 ? 2 * noteDuration : noteDuration),
  );
}
