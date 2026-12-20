import type { ScaleDegree } from "../scaleDegree";
import type { SessionHistory } from "../sessionHistory";
import type { Attempt } from "../sessionRecord";
import { meetsPercent } from "../unlockRule";
import type { PlannerSettings } from "./course";

/** Which degrees an item weights up, before the planner's repeat weight. */
export interface DegreeWeighting {
  /** Weighted by `newToneWeight` until each has `degreeWeightRule.newToneAnswers` answers in `courseExercises`. */
  readonly newTones: readonly ScaleDegree[];
  /** The identities of the course's exercises, whose answers count toward the new tones. */
  readonly courseExercises: readonly string[];
  /** Whether degrees weak in the item's exercise are weighted by `weakDegreeWeight`. */
  readonly weakDegrees: boolean;
  readonly settings: PlannerSettings;
}

/** Starting values, to evaluate in testing. */
export const degreeWeightRule = {
  newToneAnswers: 20,
  /** A degree is weak below `weakPercent` over its latest `weakAnswers` answers in the exercise, if it has `weakMinimumAnswers`. */
  weakAnswers: 20,
  weakMinimumAnswers: 5,
  weakPercent: 80,
} as const;

interface NoteResult {
  degree: ScaleDegree;
  correct: boolean;
}

const noteResults = (attempts: readonly Attempt[]): NoteResult[] =>
  attempts.flatMap(({ expected, answered }) => expected.map(({ degree }, index) => ({ degree, correct: answered[index] === degree })));

function answersPerDegree(attempts: readonly Attempt[]): Map<ScaleDegree, number> {
  const counts = new Map<ScaleDegree, number>();
  for (const { degree } of noteResults(attempts)) counts.set(degree, (counts.get(degree) ?? 0) + 1);
  return counts;
}

function weakDegrees(attempts: readonly Attempt[]): Set<ScaleDegree> {
  const { weakAnswers, weakMinimumAnswers, weakPercent } = degreeWeightRule;
  const resultsByDegree = new Map<ScaleDegree, boolean[]>();
  for (const { degree, correct } of noteResults(attempts)) {
    const results = resultsByDegree.get(degree) ?? [];
    results.push(correct);
    resultsByDegree.set(degree, results);
  }
  const weak = new Set<ScaleDegree>();
  for (const [degree, allResults] of resultsByDegree) {
    const results = allResults.slice(-weakAnswers);
    const correct = results.filter(Boolean).length;
    if (results.length >= weakMinimumAnswers && !meetsPercent(weakPercent, correct, results.length)) weak.add(degree);
  }
  return weak;
}

/** Lowers each weight to at most `ratio` times the smallest weight above 0; weights of 0 stay 0. */
function cappedWeights(weights: ReadonlyMap<ScaleDegree, number>, ratio: number): Map<ScaleDegree, number> {
  const positive = [...weights.values()].filter((weight) => weight > 0);
  const ceiling = Math.min(...positive) * ratio;
  return new Map([...weights].map(([degree, weight]) => [degree, Math.min(weight, ceiling)]));
}

/**
 * Each of `degrees`' weight for the next item of the exercise `identity`: a new tone times `newToneWeight`, a weak
 * degree times `weakDegreeWeight` (both multiply), then capped at `maxDegreeWeightRatio` times the least. The planner
 * multiplies in the repeat weight afterwards, so a repeat weight of 0 still rules a degree out. `history` should
 * include the session in progress, so the weights react within a session.
 */
export function degreeWeights(
  degrees: readonly ScaleDegree[],
  identity: string,
  history: SessionHistory,
  weighting: DegreeWeighting,
): Map<ScaleDegree, number> {
  const { newTones, courseExercises, settings } = weighting;
  const attempts = history.records.flatMap((record) => record.attempts);
  const courseAnswers = answersPerDegree(attempts.filter((attempt) => courseExercises.includes(attempt.exercise)));
  const weak = weighting.weakDegrees ? weakDegrees(attempts.filter((attempt) => attempt.exercise === identity)) : new Set<ScaleDegree>();
  const isNew = (degree: ScaleDegree): boolean =>
    newTones.includes(degree) && (courseAnswers.get(degree) ?? 0) < degreeWeightRule.newToneAnswers;
  const weights = new Map(
    degrees.map((degree) => [
      degree,
      (isNew(degree) ? settings.newToneWeight : 1) * (weak.has(degree) ? settings.weakDegreeWeight : 1),
    ]),
  );
  return cappedWeights(weights, settings.maxDegreeWeightRatio);
}
