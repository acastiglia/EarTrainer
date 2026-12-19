import { Key, tonicPitch } from "./key";
import { NoteEvent, noteEvent } from "./noteEvent";

/** Each chord voice's level, so a four-note chord is about as loud as a single target note. */
export const cadenceVoiceLevel = 0.35;

const chordOffsets = [
  [-12, 0, 4, 7],
  [-7, 0, 5, 9],
  [-5, -1, 2, 7],
  [-12, 0, 4, 7],
];

export function cadenceEvents(key: Key, noteDuration: number): NoteEvent[] {
  const tonic = tonicPitch(key);
  return chordOffsets.map((offsets, index) =>
    noteEvent(
      offsets.map((offset) => tonic + offset),
      index * noteDuration,
      noteDuration,
      cadenceVoiceLevel,
    ),
  );
}
