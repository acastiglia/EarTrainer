import type { CadenceFrequency } from "./exercise";
import { cadenceFrequencies } from "./exercise";
import { isExerciseTypeID } from "./exercises/exerciseType";
import type { ExerciseTypeID } from "./exercises/exerciseType";
import { dictationDifficulty } from "./exercises/dictation";
import { allKeys } from "./key";
import type { Key } from "./key";
import { isContextChoice } from "./keyContext";
import type { ContextChoice } from "./keyContext";
import { isKeyboardRange } from "./keyboard";
import type { KeyboardRange } from "./keyboard";
import type { PresetNote } from "./labels";
import { isScaleDegree } from "./scaleDegree";
import type { ScaleDegree } from "./scaleDegree";

/** One answered note of a recorded session. */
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
  /** "random" for a free practice session whose blocks drew their context. */
  context: ContextChoice;
  cadenceFrequency: CadenceFrequency;
  /** The keyboard shown during the session. */
  keyboardRange: KeyboardRange;
  /** Absent for a random key. */
  practiceKey?: Key;
  /** Absent for an unlimited session. */
  questionCount?: number;
  playKeyArpeggio: boolean;
  /** The path level practised, if any; written by the native app and by the web before lessons were recorded. */
  level?: string;
  /** The lesson practised, if any, and its course. */
  lesson?: string;
  course?: string;
}

/** One answered item of a recorded session. */
export interface Attempt {
  /** The exercise identity, see `ExerciseType.identity`. */
  exercise: string;
  type: ExerciseTypeID;
  difficulty: number;
  key: Key;
  /** Notes played as part of the item that were not asked for. */
  given: PresetNote[];
  expected: PresetNote[];
  /** One per expected note. */
  answered: ScaleDegree[];
  /** How often the notes, the context or the arpeggio were replayed before answering. */
  replays: number;
  /** From the end of the prompt to the answer, rounded to 0.1 s. */
  seconds: number;
}

/** A finished practice session: its exercise, the settings it was practised with and every attempt, in order. */
export interface SessionRecord {
  version: 2;
  id: string;
  /** ISO 8601. */
  startedAt: string;
  /** ISO 8601. */
  endedAt: string;
  /** The exercise identity, see `exerciseIdentity`. */
  exercise: string;
  settings: SessionSettings;
  attempts: Attempt[];
  endedEarly: boolean;
}

/** A session record as stored before attempts, and as the native app still writes it: one answer per question. */
export interface SessionRecordVersion1 {
  id: string;
  startedAt: string;
  endedAt: string;
  exercise: string;
  settings: SessionSettings;
  answers: AnswerRecord[];
  endedEarly: boolean;
}

export function isCorrectAnswer({ degree, answered }: AnswerRecord): boolean {
  return degree === answered;
}

export function rightNoteCount({ expected, answered }: Attempt): number {
  return expected.filter(({ degree }, index) => answered[index] === degree).length;
}

/** The share of the attempt's expected notes answered right, from 0 to 1. */
export function attemptCredit(attempt: Attempt): number {
  return rightNoteCount(attempt) / attempt.expected.length;
}

/** Every answered note of the session, in order. */
export function noteAnswers(record: SessionRecord): AnswerRecord[] {
  return record.attempts.flatMap(({ key, expected, answered, replays, seconds }) =>
    expected.map(({ degree, octave }, index) => ({ key, degree, octave, answered: answered[index], replays, seconds })),
  );
}

export function correctCount(record: SessionRecord): number {
  return noteAnswers(record).filter(isCorrectAnswer).length;
}

/** The mean credit per attempt, so a melody weighs as much as a single note; undefined when nothing was answered. */
export function sessionAccuracy({ attempts }: SessionRecord): number | undefined {
  if (attempts.length === 0) return undefined;
  return attempts.reduce((sum, attempt) => sum + attemptCredit(attempt), 0) / attempts.length;
}

/** Each answer becomes a one-note melody attempt of the record's exercise. */
export function upgradedSessionRecord({ answers, ...record }: SessionRecordVersion1): SessionRecord {
  const { noteSet, context } = record.settings;
  const noteCount = new Set(noteSet.notes.map(({ degree, octave }) => `${degree}.${octave}`)).size;
  const difficulty = dictationDifficulty(1, noteCount, context === "drone" ? "drone" : "cadence");
  const attempts = answers.map(({ key, degree, octave, answered, replays, seconds }): Attempt => ({
    exercise: record.exercise,
    type: "dictation",
    difficulty,
    key,
    given: [],
    expected: [{ degree, octave }],
    answered: [answered],
    replays,
    seconds,
  }));
  return { version: 2, ...record, attempts };
}

type Fields = Record<string, unknown>;

const fieldsOf = (value: unknown): Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : {};

const isCount = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

const isKey = (value: unknown): value is Key => allKeys.includes(value as Key);

const isSeconds = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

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
  const { noteSet, context, cadenceFrequency, keyboardRange, practiceKey, questionCount, playKeyArpeggio, level, lesson, course } =
    fieldsOf(value);
  const isString = (text: unknown): text is string => typeof text === "string";
  return (
    isNoteSetSnapshot(noteSet) &&
    isContextChoice(context) &&
    cadenceFrequencies.includes(cadenceFrequency as CadenceFrequency) &&
    isKeyboardRange(keyboardRange) &&
    isOptional(practiceKey, isKey) &&
    isOptional(questionCount, isCount) &&
    typeof playKeyArpeggio === "boolean" &&
    isOptional(level, isString) &&
    isOptional(lesson, isString) &&
    isOptional(course, isString)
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
    isSeconds(seconds)
  );
}

function isAttempt(value: unknown): value is Attempt {
  const { exercise, type, difficulty, key, given, expected, answered, replays, seconds } = fieldsOf(value);
  return (
    typeof exercise === "string" &&
    isExerciseTypeID(type) &&
    Number.isInteger(difficulty) &&
    (difficulty as number) >= 1 &&
    isKey(key) &&
    Array.isArray(given) &&
    given.every(isPresetNote) &&
    Array.isArray(expected) &&
    expected.length > 0 &&
    expected.every(isPresetNote) &&
    Array.isArray(answered) &&
    answered.length === expected.length &&
    answered.every(isScaleDegree) &&
    isCount(replays) &&
    isSeconds(seconds)
  );
}

function hasSessionFields(fields: Fields): boolean {
  const { id, startedAt, endedAt, exercise, settings, endedEarly } = fields;
  return (
    typeof id === "string" &&
    typeof startedAt === "string" &&
    typeof endedAt === "string" &&
    typeof exercise === "string" &&
    isSessionSettings(settings) &&
    typeof endedEarly === "boolean"
  );
}

/**
 * The stored record's fields, with settings from before 23 Dec 2026 in today's terms: a lesson was saved as `course`,
 * and its course as `curriculum`.
 */
function withCurrentTerms(fields: Fields): Fields {
  const { curriculum, course, ...settings } = fieldsOf(fields.settings);
  return curriculum === undefined ? fields : { ...fields, settings: { ...settings, lesson: course, course: curriculum } };
}

/**
 * The record stored as `json`, or undefined if any field is missing or invalid. A version 1 record, without a
 * `version` and with `answers`, is read as one-note melody attempts.
 */
export function parseSessionRecord(json: unknown): SessionRecord | undefined {
  const fields = withCurrentTerms(fieldsOf(json));
  if (!hasSessionFields(fields)) return undefined;
  const { version, answers, attempts } = fields;
  if (version === undefined && Array.isArray(answers) && answers.every(isAnswerRecord)) {
    return upgradedSessionRecord(fields as unknown as SessionRecordVersion1);
  }
  if (version === 2 && Array.isArray(attempts) && attempts.every(isAttempt)) return fields as unknown as SessionRecord;
  return undefined;
}
