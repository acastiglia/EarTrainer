import { exerciseIdentity } from "./exercise";
import type { Level } from "./level";
import type { ScaleDegree } from "./scaleDegree";
import type { SessionHistory } from "./sessionHistory";
import { correctCount, isCorrectAnswer, noteAnswers } from "./sessionRecord";
import type { AnswerRecord, SessionRecord } from "./sessionRecord";

/** When a level counts as passed, judged over a window of the learner's most recent sessions of its exercise. */
export interface UnlockRule {
  /** How many of the latest sessions make the window. */
  readonly sessions: number;
  readonly overallPercent: number;
  readonly sessionPercent: number;
  readonly degreePercent: number;
  /** The fewest answers a degree is judged on. */
  readonly degreeAnswers: number;
  /** How many different calendar days the window's sessions must start on. */
  readonly days: number;
}

export const standardUnlockRule: UnlockRule = {
  sessions: 3,
  overallPercent: 90,
  sessionPercent: 80,
  degreePercent: 80,
  degreeAnswers: 5,
  days: 2,
};

export const unlockWindowLimits = {
  /** Shorter sessions neither pass nor block a level. */
  minimumSessionAnswers: 10,
  /** A window with fewer answers reaches back to earlier sessions, up to `maximumWindowSessions`. */
  windowAnswers: 30,
  maximumWindowSessions: 6,
} as const;

/** Minutes east of UTC at a moment. */
export type UtcOffset = (date: Date) => number;

/** The browser's time zone, including daylight saving changes. */
export const localUtcOffset: UtcOffset = (date) => -date.getTimezoneOffset();

export function fixedUtcOffset(minutes: number): UtcOffset {
  return () => minutes;
}

export interface WindowSession {
  id: string;
  correct: number;
  answers: number;
  accuracy: number;
  isMet: boolean;
}

/** A degree's result over the answers it is judged on. */
export interface DegreeResult {
  degree: ScaleDegree;
  correct: number;
  answers: number;
  /** Absent without answers. */
  accuracy?: number;
  isMet: boolean;
}

/** How a level stands against its unlock rule, for the level card. */
export interface UnlockProgress {
  /** Oldest first. */
  sessions: WindowSession[];
  /** Absent for an empty window. */
  overallAccuracy?: number;
  /** In ascending order of degree. */
  degrees: DegreeResult[];
  /** The lowest unmet degree if any is unmet, otherwise the lowest; a degree without answers is lowest. */
  weakestDegree: DegreeResult;
  days: number;
  hasEnoughSessions: boolean;
  isOverallMet: boolean;
  isEverySessionMet: boolean;
  isEveryDegreeMet: boolean;
  hasEnoughDays: boolean;
  isMet: boolean;
}

function countedSessions(history: SessionHistory, exercise: string): SessionRecord[] {
  return history.sessionsFor(exercise).filter((session) => noteAnswers(session).length >= unlockWindowLimits.minimumSessionAnswers);
}

const answerCount = (sessions: readonly SessionRecord[]): number =>
  sessions.reduce((sum, session) => sum + noteAnswers(session).length, 0);

/**
 * The sessions a level's rule is judged on, oldest first: the latest `rule.sessions` of the exercise with at least
 * `minimumSessionAnswers` answers, reaching back while they hold fewer than `windowAnswers`.
 */
export function unlockWindow(history: SessionHistory, exercise: string, rule: UnlockRule): SessionRecord[] {
  const counted = countedSessions(history, exercise);
  let count = Math.min(rule.sessions, counted.length);
  while (
    count < counted.length &&
    count < unlockWindowLimits.maximumWindowSessions &&
    answerCount(counted.slice(counted.length - count)) < unlockWindowLimits.windowAnswers
  ) {
    count += 1;
  }
  return counted.slice(counted.length - count);
}

/** Whether `correct` of `answers` reaches `percent`, compared in whole percents; never with no answers. */
export const meetsPercent = (percent: number, correct: number, answers: number): boolean =>
  answers > 0 && correct * 100 >= percent * answers;

/** Judged over the window, or over the degree's last `rule.degreeAnswers` answers when the window has fewer. */
function degreeResult(
  degree: ScaleDegree,
  windowAnswers: readonly AnswerRecord[],
  countedAnswers: readonly AnswerRecord[],
  rule: UnlockRule,
): DegreeResult {
  const inWindow = windowAnswers.filter((answer) => answer.degree === degree);
  const judged =
    inWindow.length >= rule.degreeAnswers
      ? inWindow
      : countedAnswers.filter((answer) => answer.degree === degree).slice(-rule.degreeAnswers);
  const correct = judged.filter(isCorrectAnswer).length;
  return {
    degree,
    correct,
    answers: judged.length,
    ...(judged.length > 0 ? { accuracy: correct / judged.length } : {}),
    isMet: judged.length >= rule.degreeAnswers && meetsPercent(rule.degreePercent, correct, judged.length),
  };
}

/** The lowest unmet degree if any is unmet, otherwise the lowest; a degree without answers is lowest. */
export function weakestDegree(degrees: readonly DegreeResult[]): DegreeResult {
  const isLower = (a: DegreeResult, b: DegreeResult): boolean =>
    a.isMet !== b.isMet ? !a.isMet : (a.accuracy ?? -1) < (b.accuracy ?? -1);
  let lowest = degrees[0];
  for (const result of degrees.slice(1)) {
    if (isLower(result, lowest)) lowest = result;
  }
  return lowest;
}

const isoTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/;

/** The calendar day, as `yyyy-mm-dd`, of an ISO 8601 time; undefined if it can't be read. */
export function calendarDay(time: string, utcOffset: UtcOffset): string | undefined {
  const milliseconds = isoTime.test(time) ? Date.parse(time) : NaN;
  if (Number.isNaN(milliseconds)) return undefined;
  const local = new Date(milliseconds + utcOffset(new Date(milliseconds)) * 60_000);
  return local.toISOString().slice(0, 10);
}

/** Days are calendar days at `utcOffset`, by when each session started. */
export function unlockProgress(level: Level, history: SessionHistory, utcOffset: UtcOffset): UnlockProgress {
  const rule = level.unlock;
  const exercise = exerciseIdentity(level.noteSet, level.context, level.cadenceFrequency, level.targetRange);
  const window = unlockWindow(history, exercise, rule);
  const windowAnswers = window.flatMap(noteAnswers);
  const countedAnswers = countedSessions(history, exercise).flatMap(noteAnswers);
  const sessions = window.map((session) => {
    const correct = correctCount(session);
    const answers = noteAnswers(session).length;
    const isMet = meetsPercent(rule.sessionPercent, correct, answers);
    return { id: session.id, correct, answers, accuracy: correct / answers, isMet };
  });
  const degrees = level.noteSet.degrees.map((degree) => degreeResult(degree, windowAnswers, countedAnswers, rule));
  const correct = windowAnswers.filter(isCorrectAnswer).length;
  const days = new Set(window.map(({ startedAt }) => calendarDay(startedAt, utcOffset)).filter((day) => day !== undefined)).size;
  const hasEnoughSessions = window.length >= rule.sessions;
  const isOverallMet = meetsPercent(rule.overallPercent, correct, windowAnswers.length);
  const isEverySessionMet = sessions.length > 0 && sessions.every(({ isMet }) => isMet);
  const isEveryDegreeMet = degrees.every(({ isMet }) => isMet);
  const hasEnoughDays = days >= rule.days;
  return {
    sessions,
    ...(windowAnswers.length > 0 ? { overallAccuracy: correct / windowAnswers.length } : {}),
    degrees,
    weakestDegree: weakestDegree(degrees),
    days,
    hasEnoughSessions,
    isOverallMet,
    isEverySessionMet,
    isEveryDegreeMet,
    hasEnoughDays,
    isMet: hasEnoughSessions && isOverallMet && isEverySessionMet && isEveryDegreeMet && hasEnoughDays,
  };
}
