import { exerciseIdentity } from "./exercise";
import type { CadenceFrequency } from "./exercise";
import type { KeyContext } from "./keyContext";
import type { KeyboardRange } from "./keyboard";
import type { PresetNote } from "./labels";
import { builtInNoteSet, makeNoteSet } from "./noteSet";
import type { NoteSet } from "./noteSet";
import { ScaleDegree } from "./scaleDegree";
import { standardUnlockRule } from "./unlockRule";
import type { UnlockRule } from "./unlockRule";

/** One step of a path: its notes, how they are played and when the level counts as passed. */
export interface Level {
  readonly id: string;
  readonly title: string;
  /** The level's own notes, with the level's id and title. */
  readonly noteSet: NoteSet;
  /** The notes first asked at this level, in pitch order. */
  readonly newNotes: readonly PresetNote[];
  readonly context: KeyContext;
  readonly cadenceFrequency: CadenceFrequency;
  readonly targetRange: KeyboardRange;
  readonly unlock: UnlockRule;
}

export interface LevelOptions {
  context?: KeyContext;
  cadenceFrequency?: CadenceFrequency;
  targetRange?: KeyboardRange;
  unlock?: UnlockRule;
}

const isSameNote = (a: PresetNote, b: PresetNote): boolean => a.degree === b.degree && a.octave === b.octave;

/** Undefined unless the notes make a valid note set that contains every new note. */
export function makeLevel(
  id: string,
  title: string,
  notes: readonly PresetNote[],
  newNotes: readonly PresetNote[],
  { context = "cadence", cadenceFrequency = "every", targetRange = "oneOctave", unlock = standardUnlockRule }: LevelOptions = {},
): Level | undefined {
  const noteSet = makeNoteSet(id, title, notes);
  if (!noteSet || !newNotes.every((note) => noteSet.notes.some((other) => isSameNote(note, other)))) return undefined;
  const sortedNewNotes = noteSet.notes.filter((note) => newNotes.some((other) => isSameNote(note, other)));
  return { id, title, noteSet, newNotes: sortedNewNotes, context, cadenceFrequency, targetRange, unlock };
}

/** The same identity as free practice of the level's notes and settings, so those sessions count too. */
export function levelExercise(level: Level): string {
  return exerciseIdentity(level.noteSet, level.context, level.cadenceFrequency, level.targetRange);
}

/** An ordered list of levels. */
export interface LevelPath {
  readonly id: string;
  readonly title: string;
  readonly levels: readonly Level[];
  /** Whether a level stays locked until the one before is passed. */
  readonly locksLevels: boolean;
}

export function levelInPath(path: LevelPath, id: string): Level | undefined {
  return path.levels.find((level) => level.id === id);
}

function majorKeysLevel(
  number: number,
  name: string,
  notes: readonly PresetNote[],
  newNotes: readonly PresetNote[],
  context: KeyContext = "cadence",
): Level {
  return makeLevel(`majorKeys.${number}`, `Level ${number} · ${name}`, notes, newNotes, { context })!;
}

const note = (degree: ScaleDegree, octave = 0): PresetNote => ({ degree, octave });

function majorKeysLevels(): Level[] {
  const steps: [string, PresetNote[]][] = [
    ["Do, Sol", [note(ScaleDegree.one), note(ScaleDegree.five)]],
    ["Mi", [note(ScaleDegree.three)]],
    ["Upper do", [note(ScaleDegree.one, 1)]],
    ["Re", [note(ScaleDegree.two)]],
    ["La", [note(ScaleDegree.six)]],
    ["Fa", [note(ScaleDegree.four)]],
    ["Ti", [note(ScaleDegree.seven)]],
    ["Te", [note(ScaleDegree.flatSeven)]],
    ["Me, Le", [note(ScaleDegree.flatThree), note(ScaleDegree.flatSix)]],
    ["Fi", [note(ScaleDegree.sharpFour)]],
    ["Ra", [note(ScaleDegree.flatTwo)]],
  ];
  const notes: PresetNote[] = [];
  const levels: Level[] = [];
  for (const [index, [name, newNotes]] of steps.entries()) {
    notes.push(...newNotes);
    levels.push(majorKeysLevel(index + 1, name, notes, newNotes));
  }
  const chromatic = builtInNoteSet("chromatic")!.notes;
  levels.push(majorKeysLevel(12, "All twelve", chromatic, []));
  levels.push(majorKeysLevel(13, "Drone", chromatic, [], "drone"));
  return levels;
}

/**
 * From the progressive exercises proposal: the tonic triad, the pentatonic degrees, the tendency tones,
 * the chromatic degrees, then all twelve with a drone. Upper do stays in play from level 3 to level 11.
 */
export const majorKeysPath: LevelPath = { id: "majorKeys", title: "Major keys", levels: majorKeysLevels(), locksLevels: false };

export const builtInLevelPaths: readonly LevelPath[] = [majorKeysPath];
