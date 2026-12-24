import { allScaleDegrees } from "./scaleDegree";
import type { ScaleDegree } from "./scaleDegree";
import { isCorrectAnswer, noteAnswers, sessionAccuracy } from "./sessionRecord";
import type { SessionRecord } from "./sessionRecord";

/** How a session compares with earlier sessions of its exercise. */
export interface SessionComparison {
  accuracy: number;
  /** The mean accuracy of up to `SessionHistory.comparedSessionCount` earlier sessions; absent when there are none. */
  previousAccuracy?: number;
  previousSessionCount: number;
  isPersonalBest: boolean;
}

/** A degree whose recent answers are clearly better or worse than the ones before them. */
export interface MovedDegree {
  degree: ScaleDegree;
  previousAccuracy: number;
  recentAccuracy: number;
}

/** One session's accuracy on a trend chart, with the mean of it and the sessions just before it. */
export interface TrendPoint {
  sessionID: string;
  accuracy: number;
  rollingMean: number;
}

const mean = (values: readonly number[]): number => values.reduce((sum, value) => sum + value, 0) / values.length;

/** Accuracies this close differ only by the order their shares were summed in. */
const accuracyTolerance = 1e-9;

const correctIn = (results: readonly boolean[]): number => results.filter(Boolean).length;

/** Recorded sessions, oldest first, and the comparisons made from them. */
export class SessionHistory {
  static readonly limit = 500;
  /** Sessions with fewer answers are kept but not compared. */
  static readonly minimumAnswers = 5;
  static readonly comparedSessionCount = 5;
  static readonly degreeWindow = 20;
  /** In percentage points. */
  static readonly minimumDegreeChange = 20;
  static readonly movedDegreeLimit = 3;
  static readonly trendWindow = 5;

  private _records: SessionRecord[];

  /** Keeps the most recent `limit` records. */
  constructor(records: readonly SessionRecord[] = []) {
    this._records = records.slice(-SessionHistory.limit);
  }

  get records(): readonly SessionRecord[] {
    return this._records;
  }

  /** Appends a record, dropping the oldest beyond `limit`. */
  add(record: SessionRecord): void {
    this._records = [...this._records, record].slice(-SessionHistory.limit);
  }

  sessionsFor(exercise: string): SessionRecord[] {
    return this._records.filter((record) => record.exercise === exercise);
  }

  /**
   * Undefined when the session has too few answers to compare. Earlier sessions are those of the same exercise
   * before it in the history, or all of them if it isn't in the history.
   */
  comparison(session: SessionRecord): SessionComparison | undefined {
    const accuracy = sessionAccuracy(session);
    if (!isComparable(session) || accuracy === undefined) return undefined;
    const earlier = this.earlierSessions(session).filter(isComparable);
    const previous = earlier.slice(-SessionHistory.comparedSessionCount).map((record) => sessionAccuracy(record)!);
    const rivals = earlier
      .filter((record) => noteAnswers(record).length >= noteAnswers(session).length)
      .map((record) => sessionAccuracy(record)!);
    return {
      accuracy,
      ...(previous.length > 0 ? { previousAccuracy: mean(previous) } : {}),
      previousSessionCount: previous.length,
      isPersonalBest: rivals.length > 0 && rivals.every((rival) => accuracy - rival > accuracyTolerance),
    };
  }

  /**
   * Degrees whose last `degreeWindow` answers differ from the `degreeWindow` before them by at least
   * `minimumDegreeChange` points, at most `movedDegreeLimit`: improvements first, then larger changes, then lower degrees.
   */
  movedDegrees(exercise: string): MovedDegree[] {
    const answers = this.sessionsFor(exercise).flatMap(noteAnswers);
    const window = SessionHistory.degreeWindow;
    const moved: { degree: MovedDegree; change: number }[] = [];
    for (const degree of allScaleDegrees) {
      const results = answers.filter((answer) => answer.degree === degree).map(isCorrectAnswer);
      if (results.length < 2 * window) continue;
      const recent = correctIn(results.slice(-window));
      const previous = correctIn(results.slice(-2 * window, -window));
      const change = recent - previous;
      if (Math.abs(change) * 100 < SessionHistory.minimumDegreeChange * window) continue;
      moved.push({ degree: { degree, previousAccuracy: previous / window, recentAccuracy: recent / window }, change });
    }
    moved.sort(
      (a, b) =>
        Number(b.change > 0) - Number(a.change > 0) ||
        Math.abs(b.change) - Math.abs(a.change) ||
        a.degree.degree - b.degree.degree,
    );
    return moved.slice(0, SessionHistory.movedDegreeLimit).map(({ degree }) => degree);
  }

  /** Each comparable session's accuracy, oldest first, with the mean over it and up to `trendWindow - 1` before it. */
  trend(exercise: string): TrendPoint[] {
    const sessions = this.sessionsFor(exercise).filter(isComparable);
    const accuracies = sessions.map((record) => sessionAccuracy(record)!);
    return sessions.map((record, index) => ({
      sessionID: record.id,
      accuracy: accuracies[index],
      rollingMean: mean(accuracies.slice(Math.max(0, index - SessionHistory.trendWindow + 1), index + 1)),
    }));
  }

  private earlierSessions(session: SessionRecord): SessionRecord[] {
    const sameExercise = this.sessionsFor(session.exercise);
    const index = sameExercise.findIndex((record) => record.id === session.id);
    return index === -1 ? sameExercise : sameExercise.slice(0, index);
  }
}

function isComparable(session: SessionRecord): boolean {
  return noteAnswers(session).length >= SessionHistory.minimumAnswers;
}
