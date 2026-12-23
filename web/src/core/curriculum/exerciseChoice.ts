import { weightedElement } from "../randomSource";
import type { RandomSource } from "../randomSource";
import type { SessionHistory } from "../sessionHistory";
import { attemptCorrect } from "../sessionRecord";
import { meetsPercent } from "../unlockRule";
import { exerciseIdentityOf } from "./course";
import type { Course, Exercise, ExerciseStatus, PlannerSettings } from "./course";
import { isExerciseMastered, needsReview } from "./curriculumProgress";
import type { CurriculumProgress } from "./curriculumProgress";

/** An exercise of a course with how the planner weighs it for the next block. */
export interface ExerciseChoice {
  readonly exercise: Exercise;
  readonly status: ExerciseStatus;
  readonly weight: number;
}

/** Starting values, to evaluate in testing. */
export const exerciseChoiceRule = {
  /** A mastered exercise last practised this many days ago or more is due for spaced review. */
  staleDays: 3,
  /** A stretch exercise is struggling below `strugglingPercent` of items over its latest `strugglingAttempts` attempts. */
  strugglingAttempts: 10,
  strugglingPercent: 50,
  /** A struggling stretch exercise weighs no more than this until it becomes the frontier. */
  strugglingWeight: 0.5,
  /**
   * Unmastered exercises up to this many difficulty steps above the frontier are stretch, so a course's first melodies
   * come up before its single notes are mastered.
   */
  stretchSteps: 2,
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
function lastPractised(exercise: Exercise, progress: CurriculumProgress, history: SessionHistory): number | undefined {
  const identity = exerciseIdentityOf(exercise);
  const times = history.records
    .filter(({ attempts }) => attempts.some((attempt) => attempt.exercise === identity))
    .map(({ endedAt }) => Date.parse(endedAt));
  const masteredAt = progress.masteredExercises[identity];
  if (masteredAt !== undefined) times.push(Date.parse(masteredAt));
  const known = times.filter((time) => !Number.isNaN(time));
  return known.length === 0 ? undefined : Math.max(...known);
}

function isStale(exercise: Exercise, progress: CurriculumProgress, history: SessionHistory, now: Date): boolean {
  const last = lastPractised(exercise, progress, history);
  return last === undefined || now.getTime() - last >= exerciseChoiceRule.staleDays * dayMilliseconds;
}

function isStruggling(exercise: Exercise, history: SessionHistory): boolean {
  const { strugglingAttempts, strugglingPercent } = exerciseChoiceRule;
  const recent = attemptsOf(exercise, history).slice(-strugglingAttempts);
  if (recent.length < strugglingAttempts) return false;
  return !meetsPercent(strugglingPercent, recent.filter(attemptCorrect).length, recent.length);
}

/**
 * The frontier is the lowest difficulty among unmastered exercises; unmastered exercises up to
 * `exerciseChoiceRule.stretchSteps` above it are stretch, and further above, too hard. With every exercise mastered there is no frontier.
 */
function exerciseStatus(
  exercise: Exercise,
  frontier: number,
  progress: CurriculumProgress,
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

/**
 * Each exercise of the course with its status and its weight from `settings.statusWeights`. A struggling stretch
 * exercise weighs at most `exerciseChoiceRule.strugglingWeight`; since it stays stretch only while the frontier
 * exercise is unmastered, that lasts until the frontier is mastered. `history` should include the session in progress.
 */
export function exerciseChoices(
  course: Course,
  progress: CurriculumProgress,
  history: SessionHistory,
  now: Date,
  settings: PlannerSettings,
): ExerciseChoice[] {
  const unmastered = course.exercises.filter((exercise) => !isExerciseMastered(progress, exercise));
  const frontier = Math.min(...unmastered.map(({ difficulty }) => difficulty));
  return course.exercises.map((exercise) => {
    const status = exerciseStatus(exercise, frontier, progress, history, now);
    const weight = settings.statusWeights[status];
    const isStrugglingStretch = status === "stretch" && isStruggling(exercise, history);
    return { exercise, status, weight: isStrugglingStretch ? Math.min(weight, exerciseChoiceRule.strugglingWeight) : weight };
  });
}

/**
 * An item's exercise, by weight. Within a block, `blockOpener` is the block's first exercise, and only exercises in the
 * same context (cadence or drone) are drawn, so the key context holds through the block, and a drone keeps sounding,
 * while the exercise changes from item to item; the first draw is over all of them, so each context comes up in
 * proportion to its exercises' weight. The exercise just asked weighs less by `exerciseChoiceRule.previousExerciseFactor`
 * for each item in a row it was asked, in a block or across blocks. Draws no random number when a single exercise has weight, so a one-exercise
 * course plays as a single exercise. With no weight at all, the block's opener, else the first choice. `choices` must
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
