import {
  SessionHistory,
  builtInCourses,
  lessonInCourse,
  emptyCourseProgress,
  recordHistoryProgress,
  recordSessionProgress,
  scaleDegrees,
  suggestedLesson,
} from "../core";
import type { Lesson, Course, CourseProgress, Exercise, SessionProgress, SessionRecord, UtcOffset } from "../core";
import {
  carryOverClassicProgress,
  clearCourseProgress,
  loadCourseID,
  loadCourseProgress,
  loadPracticeMode,
  loadSelectedLessonID,
  migrateRenamedKeys,
  saveCourseID,
  saveCourseProgress,
  savePracticeMode,
  saveSelectedLessonID,
} from "./storage";
import type { PracticeMode } from "./storage";

/** What a recorded session changed on the course. */
export interface SessionOutcome {
  /** In course order. */
  passedLessons: Lesson[];
  /** Newly mastered by the session's own attempts, one per identity. */
  masteredExercises: Exercise[];
}

/**
 * The learner's place in the selected course, saved as it changes: path or free practice, the course, its
 * progress, and the lesson chosen from the list, if any. Without a choice the selection follows the suggested lesson.
 * Each course keeps its own progress, checked against the session history when it is loaded.
 */
export class PracticePath {
  private _course: Course;
  private _mode: PracticeMode;
  private _progress: CourseProgress;
  private chosenLessonID: string | undefined;

  constructor(
    private readonly storage: Storage,
    history: SessionHistory,
    utcOffset: UtcOffset,
    /** The courses to choose from; the first is the default. */
    readonly courses: readonly Course[] = builtInCourses,
  ) {
    migrateRenamedKeys(storage);
    carryOverClassicProgress(storage, scaleDegrees.id);
    this._course = this.courseWithID(loadCourseID(storage)) ?? courses[0];
    this._mode = loadPracticeMode(storage);
    this._progress = loadCourseProgress(storage, this._course.id);
    this.chosenLessonID = loadSelectedLessonID(storage);
    this.checkHistory(history, utcOffset);
  }

  get course(): Course {
    return this._course;
  }

  get mode(): PracticeMode {
    return this._mode;
  }

  get progress(): CourseProgress {
    return this._progress;
  }

  get suggestedLesson(): Lesson | undefined {
    return suggestedLesson(this._progress, this._course);
  }

  /** The chosen lesson, else the suggested one, else, with every lesson passed, the last. */
  get selectedLesson(): Lesson {
    const chosen = this.chosenLessonID === undefined ? undefined : lessonInCourse(this._course, this.chosenLessonID);
    return chosen ?? this.suggestedLesson ?? this._course.lessons[this._course.lessons.length - 1];
  }

  setMode(mode: PracticeMode): void {
    this._mode = mode;
    savePracticeMode(this.storage, mode);
  }

  /**
   * Switches course and saves the choice; an unknown id is ignored. The selection follows the new
   * course's suggestion, after `history` is checked for exercises it already shows mastered.
   */
  selectCourse(id: string, history: SessionHistory, utcOffset: UtcOffset): void {
    const course = this.courseWithID(id);
    if (!course || course === this._course) return;
    this._course = course;
    saveCourseID(this.storage, id);
    this._progress = loadCourseProgress(this.storage, id);
    this.setChosenLessonID(undefined);
    this.checkHistory(history, utcOffset);
  }

  /** Choosing the suggested lesson follows the suggestion again. An id not in the course is ignored. */
  selectLesson(id: string): void {
    if (!lessonInCourse(this._course, id)) return;
    this.setChosenLessonID(id === this.suggestedLesson?.id ? undefined : id);
  }

  /**
   * Marks the exercises that `history`, which already holds `record`, now shows mastered, passes the lessons whose
   * rule is then met and returns them with the newly mastered exercises. Passing the chosen lesson makes the selection
   * follow the suggestion again.
   */
  recordSession(record: SessionRecord, history: SessionHistory, utcOffset: UtcOffset): SessionOutcome {
    return this.apply(recordSessionProgress(this._progress, this._course, record, history, utcOffset));
  }

  /** Forgets every course's progress and the chosen lesson, keeping the mode and the course. */
  reset(): void {
    this._progress = emptyCourseProgress;
    clearCourseProgress(this.storage);
    this.setChosenLessonID(undefined);
  }

  private courseWithID(id: string | undefined): Course | undefined {
    return this.courses.find((course) => course.id === id);
  }

  /** Marks what `history` already shows mastered in the selected course, saving only a change. */
  private checkHistory(history: SessionHistory, utcOffset: UtcOffset): void {
    const checked = recordHistoryProgress(this._progress, this._course, history, utcOffset);
    if (checked.masteredExercises.length > 0 || checked.passedLessons.length > 0) this.apply(checked);
  }

  /** Saves the new progress. Passing the chosen lesson makes the selection follow the suggestion again. */
  private apply({ progress, passedLessons, masteredExercises }: SessionProgress): SessionOutcome {
    this._progress = progress;
    saveCourseProgress(this.storage, this._course.id, progress);
    if (passedLessons.some(({ id }) => id === this.chosenLessonID)) this.setChosenLessonID(undefined);
    return { passedLessons, masteredExercises };
  }

  private setChosenLessonID(id: string | undefined): void {
    this.chosenLessonID = id;
    saveSelectedLessonID(this.storage, id);
  }
}
