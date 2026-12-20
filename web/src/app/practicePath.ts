import {
  SessionHistory,
  builtInCurriculum,
  classicLevels,
  courseInCurriculum,
  emptyCurriculumProgress,
  recordSessionProgress,
  suggestedCourse,
} from "../core";
import type { Course, Curriculum, CurriculumProgress, SessionRecord, UtcOffset } from "../core";
import {
  clearCurriculumProgress,
  loadCurriculumID,
  loadCurriculumProgress,
  loadPracticeMode,
  loadSelectedCourseID,
  migrateToCurricula,
  saveCurriculumProgress,
  savePracticeMode,
  saveSelectedCourseID,
} from "./storage";
import type { PracticeMode } from "./storage";

/**
 * The learner's place in the selected curriculum, saved as it changes: path or free practice, the progress, and the
 * course chosen from the list, if any. Without a choice the selection follows the suggested course.
 */
export class PracticePath {
  readonly curriculum: Curriculum;
  private _mode: PracticeMode;
  private _progress: CurriculumProgress;
  private chosenCourseID: string | undefined;

  /** Migrates the levels' progress first; `history` and `now` date the exercises it marks mastered. */
  constructor(
    private readonly storage: Storage,
    history: SessionHistory = new SessionHistory(),
    now: Date = new Date(),
  ) {
    migrateToCurricula(storage, history, now);
    const curriculumID = loadCurriculumID(storage);
    this.curriculum = (curriculumID === undefined ? undefined : builtInCurriculum(curriculumID)) ?? classicLevels;
    this._mode = loadPracticeMode(storage);
    this._progress = loadCurriculumProgress(storage, this.curriculum.id);
    this.chosenCourseID = loadSelectedCourseID(storage);
  }

  get mode(): PracticeMode {
    return this._mode;
  }

  get progress(): CurriculumProgress {
    return this._progress;
  }

  get suggestedCourse(): Course | undefined {
    return suggestedCourse(this._progress, this.curriculum);
  }

  /** The chosen course, else the suggested one, else, with every course passed, the last. */
  get selectedCourse(): Course {
    const chosen = this.chosenCourseID === undefined ? undefined : courseInCurriculum(this.curriculum, this.chosenCourseID);
    return chosen ?? this.suggestedCourse ?? this.curriculum.courses[this.curriculum.courses.length - 1];
  }

  setMode(mode: PracticeMode): void {
    this._mode = mode;
    savePracticeMode(this.storage, mode);
  }

  /** Choosing the suggested course follows the suggestion again. An id not in the curriculum is ignored. */
  selectCourse(id: string): void {
    if (!courseInCurriculum(this.curriculum, id)) return;
    this.setChosenCourseID(id === this.suggestedCourse?.id ? undefined : id);
  }

  /**
   * Marks the exercises that `history`, which already holds `record`, now shows mastered, passes the courses whose
   * rule is then met and returns them. Passing the chosen course makes the selection follow the suggestion again.
   */
  recordSession(record: SessionRecord, history: SessionHistory, utcOffset: UtcOffset): Course[] {
    const { progress, passedCourses } = recordSessionProgress(this._progress, this.curriculum, record, history, utcOffset);
    this._progress = progress;
    saveCurriculumProgress(this.storage, this.curriculum.id, progress);
    if (passedCourses.some(({ id }) => id === this.chosenCourseID)) this.setChosenCourseID(undefined);
    return passedCourses;
  }

  /** Forgets every curriculum's progress and the chosen course, keeping the mode. */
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
