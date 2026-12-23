import type { SessionHistory } from "../sessionHistory";
import type { SessionRecord } from "../sessionRecord";
import type { UtcOffset } from "../unlockRule";
import { coreExercises, exerciseIdentityOf, splitExerciseTones } from "./course";
import type { Course, Curriculum, Exercise } from "./course";
import { isSlipping, masteryProgress } from "./mastery";

/**
 * A learner's progress on one curriculum: the courses passed, in the order they were passed, and the identities of
 * the exercises mastered, each with when. Both are sticky, so they survive trimmed history and weaker sessions.
 */
export interface CurriculumProgress {
  readonly passedCourseIDs: readonly string[];
  /** Exercise identity → ISO 8601 time. */
  readonly masteredExercises: Readonly<Record<string, string>>;
}

export const emptyCurriculumProgress: CurriculumProgress = { passedCourseIDs: [], masteredExercises: {} };

export function isCoursePassed(progress: CurriculumProgress, course: Course): boolean {
  return progress.passedCourseIDs.includes(course.id);
}

export function isExerciseMastered(progress: CurriculumProgress, exercise: Exercise): boolean {
  return Object.hasOwn(progress.masteredExercises, exerciseIdentityOf(exercise));
}

/** Mastered, but below the review accuracy over its latest attempts. It stays mastered. */
export function needsReview(progress: CurriculumProgress, exercise: Exercise, history: SessionHistory): boolean {
  return isExerciseMastered(progress, exercise) && isSlipping(exercise, history);
}

/** The first course, in curriculum order, not yet passed; undefined once every course is passed. */
export function suggestedCourse(progress: CurriculumProgress, curriculum: Curriculum): Course | undefined {
  return curriculum.courses.find((course) => !isCoursePassed(progress, course));
}

/** Every core exercise mastered, and the difficulties of the mastered exercises add up to the course's points. */
export function isPassRuleMet(progress: CurriculumProgress, course: Course): boolean {
  const mastered = course.exercises.filter((exercise) => isExerciseMastered(progress, exercise));
  return coreExercises(course).every((exercise) => mastered.includes(exercise)) && difficultySum(mastered) >= course.pass.points;
}

const difficultySum = (exercises: readonly Exercise[]): number => exercises.reduce((sum, { difficulty }) => sum + difficulty, 0);

/**
 * The exercise that passing the course waits on next: the first core exercise not mastered, else the easiest exercise
 * not mastered; none once the course is passed or every exercise is mastered.
 */
export function focusExercise(progress: CurriculumProgress, course: Course): Exercise | undefined {
  if (isCoursePassed(progress, course)) return undefined;
  const unmastered = course.exercises.filter((exercise) => !isExerciseMastered(progress, exercise));
  const core = unmastered.find(({ core }) => core);
  if (core) return core;
  const easiest = Math.min(...unmastered.map(({ difficulty }) => difficulty));
  return unmastered.find(({ difficulty }) => difficulty === easiest);
}

/** An unpassed course is never shown as quite there. */
const unpassedFractionLimit = 0.95;

/**
 * How far the course is towards passing, from 0 to 1, with `fractionOf` saying how far an unmastered exercise is
 * towards mastery. The lesser of the two halves of the pass rule: the core exercises, weighted by difficulty, and the
 * points, counting part of the focus exercise's.
 */
export function coursePassFraction(
  progress: CurriculumProgress,
  course: Course,
  fractionOf: (exercise: Exercise) => number,
): number {
  if (isCoursePassed(progress, course)) return 1;
  const fraction = (exercise: Exercise) => (isExerciseMastered(progress, exercise) ? 1 : fractionOf(exercise));
  const core = coreExercises(course);
  const coreShare =
    core.length === 0 ? 1 : core.reduce((sum, exercise) => sum + exercise.difficulty * fraction(exercise), 0) / difficultySum(core);
  const focus = focusExercise(progress, course);
  const points =
    difficultySum(course.exercises.filter((exercise) => isExerciseMastered(progress, exercise))) +
    (focus ? fraction(focus) * focus.difficulty : 0);
  return Math.min(unpassedFractionLimit, coreShare, points / course.pass.points);
}

/**
 * Whether mastering `mastered` shows `other` is mastered too: the same type and other parameters, tones that all
 * belong to `mastered`'s, and a difficulty no higher.
 */
function includesExercise(mastered: Exercise, other: Exercise): boolean {
  const outer = splitExerciseTones(mastered);
  const inner = splitExerciseTones(other);
  return (
    outer.otherParams === inner.otherParams &&
    other.difficulty <= mastered.difficulty &&
    inner.tones.notes.every((note) => outer.tones.notes.some(({ degree, octave }) => degree === note.degree && octave === note.octave))
  );
}

/** What checking the history changed. */
export interface SessionProgress {
  progress: CurriculumProgress;
  /** In curriculum order. */
  passedCourses: Course[];
  /**
   * The exercises newly mastered by their own attempts, one per identity, in curriculum order; not those marked
   * mastered only because a newly mastered exercise includes them.
   */
  masteredExercises: Exercise[];
}

/**
 * Checks mastery of the curriculum's exercises practised in `session`, marks each newly mastered one and the
 * exercises it includes mastered at the session's end, then passes every course whose rule is now met.
 * `history` should already include the session.
 */
export function recordSessionProgress(
  progress: CurriculumProgress,
  curriculum: Curriculum,
  session: SessionRecord,
  history: SessionHistory,
  utcOffset: UtcOffset,
): SessionProgress {
  const practisedAt = new Map(session.attempts.map(({ exercise }) => [exercise, session.endedAt]));
  return recordProgress(progress, curriculum, practisedAt, history, utcOffset);
}

/**
 * Checks mastery of every exercise of the curriculum against the saved history, for a history that already meets the
 * rule without a session having recorded it, then passes every course whose rule is now met. An exercise counts as
 * mastered at the end of its latest session, not now, so the time says when it was last practised.
 */
export function recordHistoryProgress(
  progress: CurriculumProgress,
  curriculum: Curriculum,
  history: SessionHistory,
  utcOffset: UtcOffset,
): SessionProgress {
  const practisedAt = new Map(
    history.records.flatMap(({ attempts, endedAt }) => attempts.map(({ exercise }) => [exercise, endedAt] as const)),
  );
  return recordProgress(progress, curriculum, practisedAt, history, utcOffset);
}

/**
 * Checks the curriculum's exercises whose identity is in `practisedAt`, which gives the time each is marked mastered.
 * An exercise mastered because others include it takes the latest of their times.
 */
function recordProgress(
  progress: CurriculumProgress,
  curriculum: Curriculum,
  practisedAt: ReadonlyMap<string, string>,
  history: SessionHistory,
  utcOffset: UtcOffset,
): SessionProgress {
  const exercises = curriculum.courses.flatMap((course) => course.exercises);
  const newlyMastered = exercises.filter(
    (exercise) =>
      practisedAt.has(exerciseIdentityOf(exercise)) &&
      !isExerciseMastered(progress, exercise) &&
      masteryProgress(exercise, history, utcOffset).isMet,
  );
  const newTimes = new Map(newlyMastered.map((exercise) => [exerciseIdentityOf(exercise), practisedAt.get(exerciseIdentityOf(exercise))!]));
  const masteredExercises = { ...progress.masteredExercises };
  for (const exercise of exercises) {
    const identity = exerciseIdentityOf(exercise);
    if (Object.hasOwn(masteredExercises, identity)) continue;
    const including = newlyMastered.filter((mastered) => includesExercise(mastered, exercise));
    const time = newTimes.get(identity) ?? including.map((mastered) => newTimes.get(exerciseIdentityOf(mastered))!).sort().at(-1);
    if (time !== undefined) masteredExercises[identity] = time;
  }
  const withMastery = { ...progress, masteredExercises };
  const passedCourses = curriculum.courses.filter((course) => !isCoursePassed(progress, course) && isPassRuleMet(withMastery, course));
  const identities = new Set<string>();
  const masteredOnce = newlyMastered.filter((exercise) => {
    const identity = exerciseIdentityOf(exercise);
    if (identities.has(identity)) return false;
    identities.add(identity);
    return true;
  });
  return { progress: passCourses(withMastery, passedCourses), passedCourses, masteredExercises: masteredOnce };
}

export function passCourses(progress: CurriculumProgress, courses: readonly Course[]): CurriculumProgress {
  const passedCourseIDs = [...progress.passedCourseIDs];
  for (const { id } of courses) {
    if (!passedCourseIDs.includes(id)) passedCourseIDs.push(id);
  }
  return { ...progress, passedCourseIDs };
}

const isStringRecord = (value: unknown): value is Record<string, string> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry) => typeof entry === "string");

/** The progress stored as `json`, or undefined unless it has a list of course ids and a record of mastery times. */
export function parseCurriculumProgress(json: unknown): CurriculumProgress | undefined {
  if (typeof json !== "object" || json === null) return undefined;
  const { passedCourseIDs, masteredExercises } = json as Record<string, unknown>;
  if (!Array.isArray(passedCourseIDs) || !passedCourseIDs.every((id) => typeof id === "string")) return undefined;
  if (!isStringRecord(masteredExercises)) return undefined;
  return { passedCourseIDs, masteredExercises };
}
