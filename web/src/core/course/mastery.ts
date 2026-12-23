import type { ScaleDegree } from "../scaleDegree";
import type { SessionHistory } from "../sessionHistory";
import { attemptCorrect } from "../sessionRecord";
import type { Attempt } from "../sessionRecord";
import { calendarDay, meetsPercent, weakestDegree } from "../unlockRule";
import type { DegreeResult, UtcOffset } from "../unlockRule";
import { exerciseDegrees, exerciseIdentityOf } from "./lesson";
import type { Exercise } from "./lesson";

/** When an exercise counts as mastered, judged over the learner's latest attempts of it. */
export interface MasteryRule {
  /** How many of the latest attempts make the window. */
  readonly attempts: number;
  /** Of items, so a multi-note item counts only if every note is right. */
  readonly overallPercent: number;
  /** Of notes. */
  readonly degreePercent: number;
  /** The fewest notes a degree is judged on. */
  readonly degreeNotes: number;
  /** How many different calendar days the window's attempts must be on. */
  readonly days: number;
  /** A mastered exercise needs review below `reviewPercent` of items over this many latest attempts. */
  readonly reviewAttempts: number;
  readonly reviewPercent: number;
}

/** Starting values for every exercise type, to evaluate in testing. */
export const masteryRule: MasteryRule = {
  attempts: 30,
  overallPercent: 85,
  degreePercent: 80,
  degreeNotes: 5,
  days: 2,
  reviewAttempts: 20,
  reviewPercent: 70,
};

/** How an exercise stands against the mastery rule, for the lesson card. */
export interface MasteryProgress {
  /** Attempts in the window. */
  attempts: number;
  /** Of items; absent for an empty window. */
  overallAccuracy?: number;
  /** In the exercise's order of degrees, with notes as answers. */
  degrees: DegreeResult[];
  weakestDegree: DegreeResult;
  days: number;
  hasEnoughAttempts: boolean;
  isOverallMet: boolean;
  isEveryDegreeMet: boolean;
  hasEnoughDays: boolean;
  isMet: boolean;
}

interface DatedAttempt {
  attempt: Attempt;
  /** The start of the attempt's session, ISO 8601. */
  startedAt: string;
}

interface NoteResult {
  degree: ScaleDegree;
  correct: boolean;
}

/** Every attempt of the exercise in the history, oldest first. */
function exerciseAttempts(exercise: Exercise, history: SessionHistory): DatedAttempt[] {
  const identity = exerciseIdentityOf(exercise);
  return history.records.flatMap(({ startedAt, attempts }) =>
    attempts.filter((attempt) => attempt.exercise === identity).map((attempt) => ({ attempt, startedAt })),
  );
}

const noteResults = (attempts: readonly DatedAttempt[]): NoteResult[] =>
  attempts.flatMap(({ attempt: { expected, answered } }) =>
    expected.map(({ degree }, index) => ({ degree, correct: answered[index] === degree })),
  );

/** Judged over the window, or over the degree's last `rule.degreeNotes` notes in every attempt when the window has fewer. */
function degreeResult(
  degree: ScaleDegree,
  windowNotes: readonly NoteResult[],
  allNotes: readonly NoteResult[],
  rule: MasteryRule,
): DegreeResult {
  const inWindow = windowNotes.filter((note) => note.degree === degree);
  const judged =
    inWindow.length >= rule.degreeNotes ? inWindow : allNotes.filter((note) => note.degree === degree).slice(-rule.degreeNotes);
  const correct = judged.filter((note) => note.correct).length;
  return {
    degree,
    correct,
    answers: judged.length,
    ...(judged.length > 0 ? { accuracy: correct / judged.length } : {}),
    isMet: judged.length >= rule.degreeNotes && meetsPercent(rule.degreePercent, correct, judged.length),
  };
}

/** Days are calendar days at `utcOffset`, by when each attempt's session started. */
export function masteryProgress(
  exercise: Exercise,
  history: SessionHistory,
  utcOffset: UtcOffset,
  rule: MasteryRule = masteryRule,
): MasteryProgress {
  const attempts = exerciseAttempts(exercise, history);
  const window = attempts.slice(-rule.attempts);
  const windowNotes = noteResults(window);
  const allNotes = noteResults(attempts);
  const degrees = exerciseDegrees(exercise).map((degree) => degreeResult(degree, windowNotes, allNotes, rule));
  const correct = window.filter(({ attempt }) => attemptCorrect(attempt)).length;
  const days = new Set(window.map(({ startedAt }) => calendarDay(startedAt, utcOffset)).filter((day) => day !== undefined)).size;
  const hasEnoughAttempts = window.length >= rule.attempts;
  const isOverallMet = meetsPercent(rule.overallPercent, correct, window.length);
  const isEveryDegreeMet = degrees.every(({ isMet }) => isMet);
  const hasEnoughDays = days >= rule.days;
  return {
    attempts: window.length,
    ...(window.length > 0 ? { overallAccuracy: correct / window.length } : {}),
    degrees,
    weakestDegree: weakestDegree(degrees),
    days,
    hasEnoughAttempts,
    isOverallMet,
    isEveryDegreeMet,
    hasEnoughDays,
    isMet: hasEnoughAttempts && isOverallMet && isEveryDegreeMet && hasEnoughDays,
  };
}

/** An unmet exercise is never shown as quite full. */
const unmetFractionLimit = 0.95;

/**
 * How far the exercise is towards mastery, from 0 to 1, as its ring shows it: the mean of equal parts for the answers
 * given, the overall accuracy, the degrees met and the days. Accuracy counts only as far as there are answers behind
 * it. 1 only when the rule is met.
 */
export function masteryFraction(progress: MasteryProgress, rule: MasteryRule = masteryRule): number {
  if (progress.isMet) return 1;
  const evidence = Math.min(1, progress.attempts / rule.attempts);
  const accuracy = progress.isOverallMet ? 1 : Math.min(1, (progress.overallAccuracy ?? 0) / (rule.overallPercent / 100));
  const degrees = progress.degrees.filter(({ isMet }) => isMet).length / progress.degrees.length;
  const days = Math.min(1, progress.days / rule.days);
  return Math.min(unmetFractionLimit, (evidence + evidence * accuracy + degrees + days) / 4);
}

/**
 * Whether the latest `rule.reviewAttempts` attempts of the exercise fall below `rule.reviewPercent` of items. Fewer
 * attempts than that are too few to judge, so they never do.
 */
export function isSlipping(exercise: Exercise, history: SessionHistory, rule: MasteryRule = masteryRule): boolean {
  const recent = exerciseAttempts(exercise, history).slice(-rule.reviewAttempts);
  if (recent.length < rule.reviewAttempts) return false;
  const correct = recent.filter(({ attempt }) => attemptCorrect(attempt)).length;
  return !meetsPercent(rule.reviewPercent, correct, recent.length);
}
