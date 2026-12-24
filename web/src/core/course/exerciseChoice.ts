import { weightedElement } from "../randomSource";
import type { RandomSource } from "../randomSource";
import type { SessionHistory } from "../sessionHistory";
import { rightNoteCount } from "../sessionRecord";
import { meetsPercent } from "../unlockRule";
import { exerciseIdentityOf } from "./lesson";
import type { Lesson, Exercise, ExerciseStatus, PlannerSettings } from "./lesson";
import { isExerciseMastered, needsReview } from "./courseProgress";
import type { CourseProgress } from "./courseProgress";

/** An exercise of a lesson with how the planner weighs it for the next block. */
export interface ExerciseChoice {
  readonly exercise: Exercise;
  readonly status: ExerciseStatus;
  readonly weight: number;
}

/** Starting values, to evaluate in testing. */
export const exerciseChoiceRule = {
  /** A mastered exercise last practised this many days ago or more is due for spaced review. */
  staleDays: 3,
  /**
   * A stretch exercise is struggling below `strugglingPercent` of notes over its latest `strugglingAttempts` attempts.
   * Half the notes is near guessing on a small set, and half of 3-note melodies fully right is about 80% of notes.
   */
  strugglingAttempts: 10,
  strugglingPercent: 70,
  /** A struggling stretch exercise weighs no more than this until it becomes the frontier. */
  strugglingWeight: 0.5,
  /**
   * Unmastered exercises up to this many difficulty steps above the frontier are stretch, so a lesson's first melodies
   * come up before its single notes are mastered.
   */
  stretchSteps: 2,
  /**
   * While a lesson has an unmastered exercise, its mastered one-note exercises weigh at least this much, so single
   * notes stay in the mix with the melodies.
   */
  masteredSingleNoteWeight: 3,
  /**
   * The exercise just asked weighs this share of its weight, once for each item in a row it was asked, while another
   * exercise in the block's context has weight: runs of one exercise die out fast, as repeated notes do.
   */
  previousExerciseFactor: 0.5,
} as const;

/** The exercise of the last item and how many items in a row asked it. */
export interface PreviousExercise {
  readonly id: string;
  readonly run: number;
}

const dayMilliseconds = 24 * 60 * 60 * 1000;

function attemptsOf(exercise: Exercise, history: SessionHistory) {
  const identity = exerciseIdentityOf(exercise);
  return history.records.flatMap(({ attempts }) => attempts.filter((attempt) => attempt.exercise === identity));
}

/** The end of the latest session with an attempt of the exercise, or when it was mastered if later; undefined if neither is known. */
function lastPractised(exercise: Exercise, progress: CourseProgress, history: SessionHistory): number | undefined {
  const identity = exerciseIdentityOf(exercise);
  const times = history.records
    .filter(({ attempts }) => attempts.some((attempt) => attempt.exercise === identity))
    .map(({ endedAt }) => Date.parse(endedAt));
  const masteredAt = progress.masteredExercises[identity];
  if (masteredAt !== undefined) times.push(Date.parse(masteredAt));
  const known = times.filter((time) => !Number.isNaN(time));
  return known.length === 0 ? undefined : Math.max(...known);
}

function isStale(exercise: Exercise, progress: CourseProgress, history: SessionHistory, now: Date): boolean {
  const last = lastPractised(exercise, progress, history);
  return last === undefined || now.getTime() - last >= exerciseChoiceRule.staleDays * dayMilliseconds;
}

function isStruggling(exercise: Exercise, history: SessionHistory): boolean {
  const { strugglingAttempts, strugglingPercent } = exerciseChoiceRule;
  const recent = attemptsOf(exercise, history).slice(-strugglingAttempts);
  if (recent.length < strugglingAttempts) return false;
  const correct = recent.reduce((sum, attempt) => sum + rightNoteCount(attempt), 0);
  const notes = recent.reduce((sum, { expected }) => sum + expected.length, 0);
  return !meetsPercent(strugglingPercent, correct, notes);
}

/**
 * The frontier is the lowest difficulty among unmastered exercises; unmastered exercises up to
 * `exerciseChoiceRule.stretchSteps` above it are stretch, and further above, too hard. With every exercise mastered there is no frontier.
 */
function exerciseStatus(
  exercise: Exercise,
  frontier: number,
  progress: CourseProgress,
  history: SessionHistory,
  now: Date,
): ExerciseStatus {
  if (isExerciseMastered(progress, exercise)) {
    if (needsReview(progress, exercise, history)) return "needsReview";
    return isStale(exercise, progress, history, now) ? "masteredStale" : "masteredRecent";
  }
  if (exercise.difficulty === frontier) return "frontier";
  return exercise.difficulty <= frontier + exerciseChoiceRule.stretchSteps ? "stretch" : "tooHard";
}

function exerciseWeight(
  exercise: Exercise,
  status: ExerciseStatus,
  hasUnmastered: boolean,
  history: SessionHistory,
  settings: PlannerSettings,
): number {
  const { strugglingWeight, masteredSingleNoteWeight } = exerciseChoiceRule;
  const weight = settings.statusWeights[status];
  if (status === "stretch" && isStruggling(exercise, history)) return Math.min(weight, strugglingWeight);
  const isMastered = status === "masteredRecent" || status === "masteredStale" || status === "needsReview";
  if (hasUnmastered && isMastered && exercise.params.length === 1) return Math.max(weight, masteredSingleNoteWeight);
  return weight;
}

/**
 * Each exercise of the lesson with its status and its weight from `settings.statusWeights`, with two exceptions. A
 * struggling stretch exercise weighs at most `exerciseChoiceRule.strugglingWeight`; since it stays stretch only while
 * the frontier exercise is unmastered, that lasts until the frontier is mastered. While the lesson has an unmastered
 * exercise, a mastered one-note exercise weighs at least `exerciseChoiceRule.masteredSingleNoteWeight`.
 * `history` should include the session in progress.
 */
export function exerciseChoices(
  lesson: Lesson,
  progress: CourseProgress,
  history: SessionHistory,
  now: Date,
  settings: PlannerSettings,
): ExerciseChoice[] {
  const unmastered = lesson.exercises.filter((exercise) => !isExerciseMastered(progress, exercise));
  const frontier = Math.min(...unmastered.map(({ difficulty }) => difficulty));
  return lesson.exercises.map((exercise) => {
    const status = exerciseStatus(exercise, frontier, progress, history, now);
    const weight = exerciseWeight(exercise, status, unmastered.length > 0, history, settings);
    return { exercise, status, weight };
  });
}

/**
 * An item's exercise, by weight. Within a block, `blockOpener` is the block's first exercise, and only exercises in the
 * same context (cadence or drone) are drawn, so the key context holds through the block, and a drone keeps sounding,
 * while the exercise changes from item to item; the first draw is over all of them, so each context comes up in
 * proportion to its exercises' weight. The exercise just asked weighs less by `exerciseChoiceRule.previousExerciseFactor`
 * for each item in a row it was asked, in a block or across blocks. Draws no random number when a single exercise has weight, so a one-exercise
 * lesson plays as a single exercise. With no weight at all, the block's opener, else the first choice. `choices` must
 * not be empty.
 */
export function chooseExercise(
  choices: readonly ExerciseChoice[],
  blockOpener: Exercise | undefined,
  random: RandomSource,
  previous?: PreviousExercise,
): ExerciseChoice {
  const weighted = choices.filter(({ weight }) => weight > 0);
  const inBlock = blockOpener === undefined ? weighted : weighted.filter(({ exercise }) => exercise.params.context === blockOpener.params.context);
  const candidates = inBlock.length > 0 ? inBlock : weighted;
  if (candidates.length === 0) return choices.find(({ exercise }) => exercise.id === blockOpener?.id) ?? choices[0];
  if (candidates.length === 1) return candidates[0];
  const factor = exerciseChoiceRule.previousExerciseFactor ** (previous?.run ?? 0);
  return weightedElement(candidates, ({ exercise, weight }) => (exercise.id === previous?.id ? weight * factor : weight), random);
}
