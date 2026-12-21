import {
  SessionHistory,
  builtInCurricula,
  builtInCurriculum,
  courseInCurriculum,
  defaultCurriculum,
  emptyCurriculumProgress,
  recordSessionProgress,
  suggestedCourse,
} from "../core";
import type { Course, Curriculum, CurriculumProgress, Exercise, SessionRecord, UtcOffset } from "../core";
import {
  clearCurriculumProgress,
  loadCurriculumProgress,
  loadPracticeMode,
  loadSelectedCourseID,
  migrateToCurricula,
  resolveCurriculumID,
  saveCurriculumID,
  saveCurriculumProgress,
  savePracticeMode,
  saveSelectedCourseID,
  seedCurriculumProgress,
} from "./storage";
import type { PracticeMode } from "./storage";

/** What a recorded session changed on the curriculum. */
export interface SessionOutcome {
  /** In curriculum order. */
  passedCourses: Course[];
  /** Newly mastered by the session's own attempts, one per identity. */
  masteredExercises: Exercise[];
}

/**
 * The learner's place in the selected curriculum, saved as it changes: path or free practice, the curriculum, its
 * progress, and the course chosen from the list, if any. Without a choice the selection follows the suggested course.
 * Each curriculum keeps its own progress.
 */
export class PracticePath {
  private _curriculum: Curriculum;
  private _mode: PracticeMode;
  private _progress: CurriculumProgress;
  private chosenCourseID: string | undefined;

  /**
   * Migrates the levels' progress first; `history` and `now` date the exercises it marks mastered, and `history` tells
   * whether the learner was on the path before there was a choice of curriculum.
   */
  constructor(
    private readonly storage: Storage,
    history: SessionHistory = new SessionHistory(),
    now: Date = new Date(),
  ) {
    migrateToCurricula(storage, history, now);
    this._curriculum = builtInCurriculum(resolveCurriculumID(storage, history)) ?? defaultCurriculum;
    seedCurriculumProgress(storage, this._curriculum.id);
    this._mode = loadPracticeMode(storage);
    this._progress = loadCurriculumProgress(storage, this._curriculum.id);
    this.chosenCourseID = loadSelectedCourseID(storage);
  }

  get curricula(): readonly Curriculum[] {
    return builtInCurricula;
  }

  get curriculum(): Curriculum {
    return this._curriculum;
  }

  get mode(): PracticeMode {
    return this._mode;
  }

  get progress(): CurriculumProgress {
    return this._progress;
  }

  get suggestedCourse(): Course | undefined {
    return suggestedCourse(this._progress, this._curriculum);
  }

  /** The chosen course, else the suggested one, else, with every course passed, the last. */
  get selectedCourse(): Course {
    const chosen = this.chosenCourseID === undefined ? undefined : courseInCurriculum(this._curriculum, this.chosenCourseID);
    return chosen ?? this.suggestedCourse ?? this._curriculum.courses[this._curriculum.courses.length - 1];
  }

  setMode(mode: PracticeMode): void {
    this._mode = mode;
    savePracticeMode(this.storage, mode);
  }

  /**
   * Switches to a built-in curriculum and saves the choice; an unknown id is ignored. Opening Scale degrees for the
   * first time carries over Classic levels progress. The selection follows the new curriculum's suggestion.
   */
  selectCurriculum(id: string): void {
    const curriculum = builtInCurriculum(id);
    if (!curriculum || curriculum === this._curriculum) return;
    this._curriculum = curriculum;
    saveCurriculumID(this.storage, id);
    seedCurriculumProgress(this.storage, id);
    this._progress = loadCurriculumProgress(this.storage, id);
    this.setChosenCourseID(undefined);
  }

  /** Choosing the suggested course follows the suggestion again. An id not in the curriculum is ignored. */
  selectCourse(id: string): void {
    if (!courseInCurriculum(this._curriculum, id)) return;
    this.setChosenCourseID(id === this.suggestedCourse?.id ? undefined : id);
  }

  /**
   * Marks the exercises that `history`, which already holds `record`, now shows mastered, passes the courses whose
   * rule is then met and returns them with the newly mastered exercises. Passing the chosen course makes the selection
   * follow the suggestion again.
   */
  recordSession(record: SessionRecord, history: SessionHistory, utcOffset: UtcOffset): SessionOutcome {
    const { progress, passedCourses, masteredExercises } = recordSessionProgress(
      this._progress,
      this._curriculum,
      record,
      history,
      utcOffset,
    );
    this._progress = progress;
    saveCurriculumProgress(this.storage, this._curriculum.id, progress);
    if (passedCourses.some(({ id }) => id === this.chosenCourseID)) this.setChosenCourseID(undefined);
    return { passedCourses, masteredExercises };
  }

  /** Forgets every curriculum's progress and the chosen course, keeping the mode and the curriculum. */
  reset(): void {
    this._progress = emptyCurriculumProgress;
    clearCurriculumProgress(this.storage);
    this.setChosenCourseID(undefined);
  }

  private setChosenCourseID(id: string | undefined): void {
    this.chosenCourseID = id;
    saveSelectedCourseID(this.storage, id);
  }
}
