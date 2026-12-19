import type { CadenceFrequency } from "./exercise";
import { cadenceFrequencies } from "./exercise";
import { allKeys } from "./key";
import type { Key } from "./key";
import { isKeyContext } from "./keyContext";
import type { KeyContext } from "./keyContext";
import { isKeyboardRange } from "./keyboard";
import type { KeyboardRange } from "./keyboard";
import type { PresetNote } from "./labels";
import { isScaleDegree } from "./scaleDegree";
import type { ScaleDegree } from "./scaleDegree";

/** One answered question of a recorded session. */
export interface AnswerRecord {
  key: Key;
  degree: ScaleDegree;
  octave: number;
  answered: ScaleDegree;
  /** How often the note, the context or the arpeggio was replayed before answering. */
  replays: number;
  /** From the end of the prompt to the answer, rounded to 0.1 s. */
  seconds: number;
}

/** The note set as it was during the session, so a later edit or deletion doesn't lose it. */
export interface NoteSetSnapshot {
  id: string;
  title: string;
  notes: PresetNote[];
}

export interface SessionSettings {
  noteSet: NoteSetSnapshot;
  context: KeyContext;
  cadenceFrequency: CadenceFrequency;
  /** The keyboard shown during the session. */
  keyboardRange: KeyboardRange;
  /** Absent for a random key. */
  practiceKey?: Key;
  /** Absent for an unlimited session. */
  questionCount?: number;
  playKeyArpeggio: boolean;
  /** The path level practised, if any. */
  level?: string;
}

/** A finished practice session: its exercise, the settings it was practised with and every answer, in order. */
export interface SessionRecord {
  id: string;
  /** ISO 8601. */
  startedAt: string;
  /** ISO 8601. */
  endedAt: string;
  /** The exercise identity, see `exerciseIdentity`. */
  exercise: string;
  settings: SessionSettings;
  answers: AnswerRecord[];
  endedEarly: boolean;
}

export function isCorrectAnswer({ degree, answered }: AnswerRecord): boolean {
  return degree === answered;
}

export function correctCount(record: SessionRecord): number {
  return record.answers.filter(isCorrectAnswer).length;
}

/** Undefined when nothing was answered. */
export function sessionAccuracy(record: SessionRecord): number | undefined {
  return record.answers.length === 0 ? undefined : correctCount(record) / record.answers.length;
}

type Fields = Record<string, unknown>;

const fieldsOf = (value: unknown): Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : {};

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

const isKey = (value: unknown): value is Key => allKeys.includes(value as Key);

const isOptional = <T>(value: unknown, check: (value: unknown) => value is T): boolean => value === undefined || check(value);

function isPresetNote(value: unknown): value is PresetNote {
  const { degree, octave } = fieldsOf(value);
  return isScaleDegree(degree) && Number.isInteger(octave);
}

function isNoteSetSnapshot(value: unknown): value is NoteSetSnapshot {
  const { id, title, notes } = fieldsOf(value);
  return typeof id === "string" && typeof title === "string" && Array.isArray(notes) && notes.every(isPresetNote);
}

function isSessionSettings(value: unknown): value is SessionSettings {
  const { noteSet, context, cadenceFrequency, keyboardRange, practiceKey, questionCount, playKeyArpeggio, level } = fieldsOf(value);
  return (
    isNoteSetSnapshot(noteSet) &&
    isKeyContext(context) &&
    cadenceFrequencies.includes(cadenceFrequency as CadenceFrequency) &&
    isKeyboardRange(keyboardRange) &&
    isOptional(practiceKey, isKey) &&
    isOptional(questionCount, isCount) &&
    typeof playKeyArpeggio === "boolean" &&
    isOptional(level, (level): level is string => typeof level === "string")
  );
}

function isAnswerRecord(value: unknown): value is AnswerRecord {
  const { key, degree, octave, answered, replays, seconds } = fieldsOf(value);
  return (
    isKey(key) &&
    isScaleDegree(degree) &&
    Number.isInteger(octave) &&
    isScaleDegree(answered) &&
    isCount(replays) &&
    typeof seconds === "number" &&
    Number.isFinite(seconds) &&
    seconds >= 0
  );
}

/** The record stored as `json`, or undefined if any field is missing or invalid. */
export function parseSessionRecord(json: unknown): SessionRecord | undefined {
  const { id, startedAt, endedAt, exercise, settings, answers, endedEarly } = fieldsOf(json);
  const isValid =
    typeof id === "string" &&
    typeof startedAt === "string" &&
    typeof endedAt === "string" &&
    typeof exercise === "string" &&
    isSessionSettings(settings) &&
    Array.isArray(answers) &&
    answers.every(isAnswerRecord) &&
    typeof endedEarly === "boolean";
  return isValid ? (json as SessionRecord) : undefined;
}
