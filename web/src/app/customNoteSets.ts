import { allKeys, customNoteSetIDPrefix, decodeCustomNoteSets, encodeCustomNoteSets, noteSetPreviewEventsInKey, randomElement } from "../core";
import type { NoteEvent, NoteSet, PresetNote, RandomSource } from "../core";

export const noteSetsKey = "earTrainer.noteSets";

/** A fresh id for a learner's note set; the prefix keeps it apart from every built-in id. */
export function newNoteSetID(randomUUID: () => string = () => crypto.randomUUID()): string {
  return customNoteSetIDPrefix + randomUUID();
}

/** The learner's note sets, skipping any saved entry that is malformed, invalid or a repeated id. */
export function loadCustomNoteSets(storage: Storage): NoteSet[] {
  try {
    return decodeCustomNoteSets(storage.getItem(noteSetsKey) ?? "[]");
  } catch {
    return [];
  }
}

export function saveCustomNoteSets(storage: Storage, noteSets: readonly NoteSet[]): void {
  try {
    storage.setItem(noteSetsKey, encodeCustomNoteSets(noteSets));
  } catch {
    return;
  }
}

/** A cadence in a random key, then the notes one at a time in ascending order. */
export function noteSetPreviewEvents(notes: readonly PresetNote[], noteDuration: number, random: RandomSource): NoteEvent[] {
  return noteSetPreviewEventsInKey(notes, randomElement(allKeys, random), noteDuration);
}
