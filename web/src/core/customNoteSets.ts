import { cadenceEvents } from "./cadence";
import { Key, tonicPitch } from "./key";
import { KeyboardRange } from "./keyboard";
import { PresetNote } from "./labels";
import { NoteEvent, noteEvent } from "./noteEvent";
import { NoteSet, builtInNoteSet, defaultNoteSet, makeNoteSet } from "./noteSet";
import { solfege } from "./scaleDegree";

/** Every custom set's id starts with this, so it can't collide with a built-in id. */
export const customNoteSetIDPrefix = "custom-";

export function isCustomNoteSetID(id: string): boolean {
  return id.startsWith(customNoteSetIDPrefix);
}

/** The built-in or custom set with this id; Do, Mi, Sol if there is none, for example after a deletion. */
export function resolveNoteSet(id: string, customNoteSets: readonly NoteSet[]): NoteSet {
  return builtInNoteSet(id) ?? customNoteSets.find((noteSet) => noteSet.id === id) ?? defaultNoteSet;
}

const semitonesAboveTonic = ({ degree, octave }: PresetNote): number => octave * 12 + degree;

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** The notes' solfège in ascending order, for example "Mi, Fa, Ti", as the built-in titles are written. */
export function defaultNoteSetTitle(notes: readonly PresetNote[]): string {
  return [...notes]
    .sort((a, b) => semitonesAboveTonic(a) - semitonesAboveTonic(b))
    .map(({ degree }) => capitalized(solfege(degree)))
    .join(", ");
}

/** Whether the set has an octave-1 note other than upper do, which the one-octave keyboard can't show. */
export function needsTwoOctaves(noteSet: NoteSet): boolean {
  return noteSet.notes.some(({ degree, octave }) => octave === 1 && degree !== 0);
}

/** Two octaves while the set needs them; otherwise the learner's setting. */
export function practiceKeyboardRange(setting: KeyboardRange, noteSet: NoteSet): KeyboardRange {
  return needsTwoOctaves(noteSet) ? "twoOctaves" : setting;
}

/** A cadence in `key`, then the notes one at a time in ascending order, after a beat's rest. */
export function noteSetPreviewEventsInKey(notes: readonly PresetNote[], key: Key, noteDuration: number): NoteEvent[] {
  const cadence = cadenceEvents(key, noteDuration);
  const start = (cadence.length + 1) * noteDuration;
  const pitches = notes.map((note) => tonicPitch(key) + semitonesAboveTonic(note)).sort((a, b) => a - b);
  const melody = pitches.map((pitch, index) => noteEvent([pitch], start + index * noteDuration, noteDuration));
  return [...cadence, ...melody];
}

/**
 * The learner's sets saved as JSON, skipping any entry that is malformed, invalid, lacks the custom prefix
 * or repeats an id. Anything other than a JSON array gives no sets.
 */
export function decodeCustomNoteSets(json: string): NoteSet[] {
  const noteSets: NoteSet[] = [];
  for (const entry of parseArray(json)) {
    const noteSet = parseNoteSet(entry);
    if (noteSet && !noteSets.some(({ id }) => id === noteSet.id)) noteSets.push(noteSet);
  }
  return noteSets;
}

/** The sets as a JSON array of id, title and notes, the shape `decodeCustomNoteSets` reads. */
export function encodeCustomNoteSets(noteSets: readonly NoteSet[]): string {
  return JSON.stringify(noteSets.map(({ id, title, notes }) => ({ id, title, notes })));
}

function parseArray(json: string): unknown[] {
  try {
    const value: unknown = JSON.parse(json);
    return Array.isArray(value) ? value : [];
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
