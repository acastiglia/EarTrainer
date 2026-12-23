import {
  SessionHistory,
  builtInCurricula,
  courseInCurriculum,
  emptyCurriculumProgress,
  recordHistoryProgress,
  recordSessionProgress,
  scaleDegrees,
  suggestedCourse,
} from "../core";
import type { Course, Curriculum, CurriculumProgress, Exercise, SessionProgress, SessionRecord, UtcOffset } from "../core";
import {
  carryOverClassicProgress,
  clearCurriculumProgress,
  loadCurriculumID,
  loadCurriculumProgress,
  loadPracticeMode,
  loadSelectedCourseID,
  saveCurriculumID,
  saveCurriculumProgress,
  savePracticeMode,
  saveSelectedCourseID,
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
 * Each curriculum keeps its own progress, checked against the session history when it is loaded.
 */
export class PracticePath {
  private _curriculum: Curriculum;
  private _mode: PracticeMode;
  private _progress: CurriculumProgress;
  private chosenCourseID: string | undefined;

  constructor(
    private readonly storage: Storage,
    history: SessionHistory,
    utcOffset: UtcOffset,
    /** The curricula to choose from; the first is the default. */
    readonly curricula: readonly Curriculum[] = builtInCurricula,
  ) {
    carryOverClassicProgress(storage, scaleDegrees.id);
    this._curriculum = this.curriculumWithID(loadCurriculumID(storage)) ?? curricula[0];
    this._mode = loadPracticeMode(storage);
    this._progress = loadCurriculumProgress(storage, this._curriculum.id);
    this.chosenCourseID = loadSelectedCourseID(storage);
    this.checkHistory(history, utcOffset);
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
   * Switches curriculum and saves the choice; an unknown id is ignored. The selection follows the new
   * curriculum's suggestion, after `history` is checked for exercises it already shows mastered.
   */
  selectCurriculum(id: string, history: SessionHistory, utcOffset: UtcOffset): void {
    const curriculum = this.curriculumWithID(id);
    if (!curriculum || curriculum === this._curriculum) return;
    this._curriculum = curriculum;
    saveCurriculumID(this.storage, id);
    this._progress = loadCurriculumProgress(this.storage, id);
    this.setChosenCourseID(undefined);
    this.checkHistory(history, utcOffset);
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
    return this.apply(recordSessionProgress(this._progress, this._curriculum, record, history, utcOffset));
  }

  /** Forgets every curriculum's progress and the chosen course, keeping the mode and the curriculum. */
  reset(): void {
    this._progress = emptyCurriculumProgress;
    clearCurriculumProgress(this.storage);
    this.setChosenCourseID(undefined);
  }

  private curriculumWithID(id: string | undefined): Curriculum | undefined {
    return this.curricula.find((curriculum) => curriculum.id === id);
  }

  /** Marks what `history` already shows mastered in the selected curriculum, saving only a change. */
  private checkHistory(history: SessionHistory, utcOffset: UtcOffset): void {
    const checked = recordHistoryProgress(this._progress, this._curriculum, history, utcOffset);
    if (checked.masteredExercises.length > 0 || checked.passedCourses.length > 0) this.apply(checked);
  }

  /** Saves the new progress. Passing the chosen course makes the selection follow the suggestion again. */
  private apply({ progress, passedCourses, masteredExercises }: SessionProgress): SessionOutcome {
    this._progress = progress;
    saveCurriculumProgress(this.storage, this._curriculum.id, progress);
    if (passedCourses.some(({ id }) => id === this.chosenCourseID)) this.setChosenCourseID(undefined);
    return { passedCourses, masteredExercises };
  }

  private setChosenCourseID(id: string | undefined): void {
    this.chosenCourseID = id;
    saveSelectedCourseID(this.storage, id);
  }
}
