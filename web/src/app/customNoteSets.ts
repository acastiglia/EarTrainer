import { allKeys, builtInNoteSet, cadenceEvents, defaultNoteSet, makeNoteSet, noteEvent, randomElement, solfege, tonicPitch } from "../core";
import type { KeyboardRange, NoteEvent, NoteSet, PresetNote, RandomSource } from "../core";

export const noteSetsKey = "earTrainer.noteSets";

const customIDPrefix = "custom-";

/** A fresh id for a learner's note set; the prefix keeps it apart from every built-in id. */
export function newNoteSetID(randomUUID: () => string = () => crypto.randomUUID()): string {
  return customIDPrefix + randomUUID();
}

export function isCustomNoteSetID(id: string): boolean {
  return id.startsWith(customIDPrefix);
}

/** The learner's note sets, skipping any saved entry that is malformed, invalid or a repeated id. */
export function loadCustomNoteSets(storage: Storage): NoteSet[] {
  const entries = readEntries(storage);
  const noteSets: NoteSet[] = [];
  for (const entry of entries) {
    const noteSet = parseNoteSet(entry);
    if (noteSet && !noteSets.some(({ id }) => id === noteSet.id)) noteSets.push(noteSet);
  }
  return noteSets;
}

export function saveCustomNoteSets(storage: Storage, noteSets: readonly NoteSet[]): void {
  const entries = noteSets.map(({ id, title, notes }) => ({ id, title, notes }));
  try {
    storage.setItem(noteSetsKey, JSON.stringify(entries));
  } catch {
    return;
  }
}

function readEntries(storage: Storage): unknown[] {
  try {
    const json: unknown = JSON.parse(storage.getItem(noteSetsKey) ?? "[]");
    return Array.isArray(json) ? json : [];
  } catch {
    return [];
  }
}

function parseNoteSet(entry: unknown): NoteSet | undefined {
  const { id, title, notes } = (entry ?? {}) as Record<string, unknown>;
  if (typeof id !== "string" || !isCustomNoteSetID(id) || typeof title !== "string") return undefined;
  if (!Array.isArray(notes) || !notes.every(isPresetNote)) return undefined;
  return makeNoteSet(id, title, notes);
}

function isPresetNote(value: unknown): value is PresetNote {
  const { degree, octave } = (value ?? {}) as Record<string, unknown>;
  return Number.isInteger(degree) && (degree as number) >= 0 && (degree as number) <= 11 && Number.isInteger(octave);
}

/** The built-in or custom set with this id; Do, Mi, Sol if there is none, for example after a deletion. */
export function resolveNoteSet(id: string, customNoteSets: readonly NoteSet[]): NoteSet {
  return builtInNoteSet(id) ?? customNoteSets.find((noteSet) => noteSet.id === id) ?? defaultNoteSet;
}

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The notes' solfège in ascending order, for example "Mi, Fa, Ti", as the built-in titles are written. */
export function defaultNoteSetTitle(notes: readonly PresetNote[]): string {
  return [...notes]
    .sort((a, b) => a.octave * 12 + a.degree - (b.octave * 12 + b.degree))
    .map(({ degree }) => capitalized(solfege(degree)))
    .join(", ");
}

/** Two octaves while the set has an octave-1 note other than upper do; otherwise the learner's setting. */
export function practiceKeyboardRange(setting: KeyboardRange, noteSet: NoteSet): KeyboardRange {
  const needsTwoOctaves = noteSet.notes.some(({ degree, octave }) => octave === 1 && degree !== 0);
  return needsTwoOctaves ? "twoOctaves" : setting;
}

/** A cadence in a random key, then the notes one at a time in ascending order. */
export function noteSetPreviewEvents(notes: readonly PresetNote[], noteDuration: number, random: RandomSource): NoteEvent[] {
  const key = randomElement(allKeys, random);
  const cadence = cadenceEvents(key, noteDuration);
  const start = (cadence.length + 1) * noteDuration;
  const pitches = notes
    .map(({ degree, octave }) => tonicPitch(key) + 12 * octave + degree)
    .sort((a, b) => a - b);
  const melody = pitches.map((pitch, index) => noteEvent([pitch], start + index * noteDuration, noteDuration));
  return [...cadence, ...melody];
}
