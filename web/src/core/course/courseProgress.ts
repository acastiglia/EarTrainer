import type { SessionHistory } from "../sessionHistory";
import type { SessionRecord } from "../sessionRecord";
import type { UtcOffset } from "../unlockRule";
import { coreExercises, exerciseIdentityOf, splitExerciseTones } from "./lesson";
import type { Lesson, Course, Exercise } from "./lesson";
import { isSlipping, masteryProgress } from "./mastery";

/**
 * A learner's progress on one course: the lessons passed, in the order they were passed, and the identities of
 * the exercises mastered, each with when. Both are sticky, so they survive trimmed history and weaker sessions.
 */
export interface CourseProgress {
  readonly passedLessonIDs: readonly string[];
  /** Exercise identity → ISO 8601 time. */
  readonly masteredExercises: Readonly<Record<string, string>>;
}

export const emptyCourseProgress: CourseProgress = { passedLessonIDs: [], masteredExercises: {} };

export function isLessonPassed(progress: CourseProgress, lesson: Lesson): boolean {
  return progress.passedLessonIDs.includes(lesson.id);
}

export function isExerciseMastered(progress: CourseProgress, exercise: Exercise): boolean {
  return Object.hasOwn(progress.masteredExercises, exerciseIdentityOf(exercise));
}

/** Mastered, but below the review accuracy over its latest attempts. It stays mastered. */
export function needsReview(progress: CourseProgress, exercise: Exercise, history: SessionHistory): boolean {
  return isExerciseMastered(progress, exercise) && isSlipping(exercise, history);
}

/** The first lesson, in course order, not yet passed; undefined once every lesson is passed. */
export function suggestedLesson(progress: CourseProgress, course: Course): Lesson | undefined {
  return course.lessons.find((lesson) => !isLessonPassed(progress, lesson));
}

/** Every core exercise mastered, and the difficulties of the mastered exercises add up to the lesson's points. */
export function isPassRuleMet(progress: CourseProgress, lesson: Lesson): boolean {
  const mastered = lesson.exercises.filter((exercise) => isExerciseMastered(progress, exercise));
  return coreExercises(lesson).every((exercise) => mastered.includes(exercise)) && difficultySum(mastered) >= lesson.pass.points;
}

const difficultySum = (exercises: readonly Exercise[]): number => exercises.reduce((sum, { difficulty }) => sum + difficulty, 0);

/**
 * The exercise that passing the lesson waits on next: the first core exercise not mastered, else the easiest exercise
 * not mastered; none once the lesson is passed or every exercise is mastered.
 */
export function focusExercise(progress: CourseProgress, lesson: Lesson): Exercise | undefined {
  if (isLessonPassed(progress, lesson)) return undefined;
  const unmastered = lesson.exercises.filter((exercise) => !isExerciseMastered(progress, exercise));
  const core = unmastered.find(({ core }) => core);
  if (core) return core;
  const easiest = Math.min(...unmastered.map(({ difficulty }) => difficulty));
  return unmastered.find(({ difficulty }) => difficulty === easiest);
}

/** An unpassed lesson is never shown as quite there. */
const unpassedFractionLimit = 0.95;

/**
 * How far the lesson is towards passing, from 0 to 1, with `fractionOf` saying how far an unmastered exercise is
 * towards mastery. The lesser of the two halves of the pass rule: the core exercises, weighted by difficulty, and the
 * points, counting part of the focus exercise's.
 */
export function lessonPassFraction(
  progress: CourseProgress,
  lesson: Lesson,
  fractionOf: (exercise: Exercise) => number,
): number {
  if (isLessonPassed(progress, lesson)) return 1;
  const fraction = (exercise: Exercise) => (isExerciseMastered(progress, exercise) ? 1 : fractionOf(exercise));
  const core = coreExercises(lesson);
  const coreShare =
    core.length === 0 ? 1 : core.reduce((sum, exercise) => sum + exercise.difficulty * fraction(exercise), 0) / difficultySum(core);
  const focus = focusExercise(progress, lesson);
  const points =
    difficultySum(lesson.exercises.filter((exercise) => isExerciseMastered(progress, exercise))) +
    (focus ? fraction(focus) * focus.difficulty : 0);
  return Math.min(unpassedFractionLimit, coreShare, points / lesson.pass.points);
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
  progress: CourseProgress;
  /** In course order. */
  passedLessons: Lesson[];
  /**
   * The exercises newly mastered by their own attempts, one per identity, in course order; not those marked
   * mastered only because a newly mastered exercise includes them.
   */
  masteredExercises: Exercise[];
}

/**
 * Checks mastery of the course's exercises practised in `session`, marks each newly mastered one and the
 * exercises it includes mastered at the session's end, then passes every lesson whose rule is now met.
 * `history` should already include the session.
 */
export function recordSessionProgress(
  progress: CourseProgress,
  course: Course,
  session: SessionRecord,
  history: SessionHistory,
  utcOffset: UtcOffset,
): SessionProgress {
  const practisedAt = new Map(session.attempts.map(({ exercise }) => [exercise, session.endedAt]));
  return recordProgress(progress, course, practisedAt, history, utcOffset);
}

/**
 * Checks mastery of every exercise of the course against the saved history, for a history that already meets the
 * rule without a session having recorded it, then passes every lesson whose rule is now met. An exercise counts as
 * mastered at the end of its latest session, not now, so the time says when it was last practised.
 */
export function recordHistoryProgress(
  progress: CourseProgress,
  course: Course,
  history: SessionHistory,
  utcOffset: UtcOffset,
): SessionProgress {
  const practisedAt = new Map(
    history.records.flatMap(({ attempts, endedAt }) => attempts.map(({ exercise }) => [exercise, endedAt] as const)),
  );
  return recordProgress(progress, course, practisedAt, history, utcOffset);
}

/**
 * Checks the course's exercises whose identity is in `practisedAt`, which gives the time each is marked mastered.
 * An exercise mastered because others include it takes the latest of their times.
 */
function recordProgress(
  progress: CourseProgress,
  course: Course,
  practisedAt: ReadonlyMap<string, string>,
  history: SessionHistory,
  utcOffset: UtcOffset,
): SessionProgress {
  const exercises = course.lessons.flatMap((lesson) => lesson.exercises);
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
  const passedLessons = course.lessons.filter((lesson) => !isLessonPassed(progress, lesson) && isPassRuleMet(withMastery, lesson));
  const identities = new Set<string>();
  const masteredOnce = newlyMastered.filter((exercise) => {
    const identity = exerciseIdentityOf(exercise);
    if (identities.has(identity)) return false;
    identities.add(identity);
    return true;
  });
  return { progress: passLessons(withMastery, passedLessons), passedLessons, masteredExercises: masteredOnce };
}

export function passLessons(progress: CourseProgress, lessons: readonly Lesson[]): CourseProgress {
  const passedLessonIDs = [...progress.passedLessonIDs];
  for (const { id } of lessons) {
    if (!passedLessonIDs.includes(id)) passedLessonIDs.push(id);
  }
  return { ...progress, passedLessonIDs };
}

const isStringRecord = (value: unknown): value is Record<string, string> =>
  typeof value === "object" &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry) => typeof entry === "string");

/** The progress stored as `json`, or undefined unless it has a list of lesson ids and a record of mastery times. */
export function parseCourseProgress(json: unknown): CourseProgress | undefined {
  if (typeof json !== "object" || json === null) return undefined;
  const { passedLessonIDs, masteredExercises } = json as Record<string, unknown>;
  if (!Array.isArray(passedLessonIDs) || !passedLessonIDs.every((id) => typeof id === "string")) return undefined;
  if (!isStringRecord(masteredExercises)) return undefined;
  return { passedLessonIDs, masteredExercises };
}
