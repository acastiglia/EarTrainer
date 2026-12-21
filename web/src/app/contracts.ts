import type {
  Course,
  Curriculum,
  CurriculumProgress,
  DegreeRecord,
  Exercise,
  ExerciseTypeID,
  Item,
  MasteryProgress,
  NoteResult,
  NoteEvent,
  NoteSet,
  Pitch,
  PracticeSettings,
  ScaleDegree,
  SessionHistory,
  SessionRecord,
  SessionScore,
  Statistics,
} from "../core";
import type { SessionOutcome } from "./practicePath";
import type { PracticeMode } from "./storage";

export const changeEvent = "change";

export interface Player {
  unlock(): Promise<void>;
  /** Plays the events in place of the ones playing; a drone keeps sounding. */
  play(events: readonly NoteEvent[]): void;
  /** Stops the events playing; a drone keeps sounding. */
  stop(): void;
  /** Sounds a steady drone of `pitches` at `level`, under whatever plays, until `stopDrone`; replaces any drone. */
  startDrone(pitches: readonly Pitch[], level: number): void;
  stopDrone(): void;
  /** Replaces the audio output with a new one, from a tap, for when the sound has stopped. */
  restart(): Promise<void>;
  /** The audio output's state in a few words, shown after Restart audio to help diagnose silence. */
  readonly status: string;
}

export interface AppModelApi extends EventTarget {
  readonly settings: Readonly<PracticeSettings>;
  readonly statistics: Statistics;
  readonly sessionHistory: SessionHistory;
  readonly player: Player;
  /** The learner's own note sets, in the order they were made. */
  readonly customNoteSets: readonly NoteSet[];
  /** The note set `settings.noteSetID` names, built-in or custom; Do, Mi, Sol if there is none. */
  readonly noteSet: NoteSet;
  readonly practiceMode: PracticeMode;
  /** The curricula the learner can choose from, in the picker's order. */
  readonly curricula: readonly Curriculum[];
  readonly curriculum: Curriculum;
  readonly curriculumProgress: CurriculumProgress;
  /** The first course not yet passed; undefined once every course is passed. */
  readonly suggestedCourse: Course | undefined;
  /** The course a path session practises: the one chosen from the list, else the suggested one. */
  readonly selectedCourse: Course;
  updateSettings(changes: Partial<PracticeSettings>): void;
  setPracticeMode(mode: PracticeMode): void;
  /** Switches curriculum, keeping each curriculum's progress; the selection follows its suggested course. */
  selectCurriculum(id: string): void;
  /** Choosing the suggested course makes the selection follow the suggestion again. */
  selectCourse(id: string): void;
  /** Whether the learner has met the exercise type before: dismissed its introduction, or has an attempt of it. */
  isExerciseTypeIntroduced(type: ExerciseTypeID): boolean;
  /** Dismisses the type's one-line introduction for good. */
  markExerciseTypeIntroduced(type: ExerciseTypeID): void;
  /** How the exercise stands against the mastery rule, in the learner's time zone. */
  masteryProgress(exercise: Exercise): MasteryProgress;
  /** Adds a custom set, or replaces the one with the same id, and selects it. */
  saveNoteSet(noteSet: NoteSet): void;
  /** Removes a custom set; if it was selected, Do, Mi, Sol is selected instead. */
  deleteNoteSet(id: string): void;
  record(expected: ScaleDegree, answered: ScaleDegree): void;
  /** Adds a finished session to the history and saves it; returns the courses it newly passes and exercises it masters. */
  recordSession(record: SessionRecord): SessionOutcome;
  /** Clears the lifetime statistics, the session history and the curriculum progress. */
  resetStatistics(): void;
}

export interface PracticeSessionApi extends EventTarget {
  /** The current item. */
  readonly item: Item;
  readonly exerciseType: ExerciseTypeID;
  /** What the learner is asked to do, such as "Play the 3 notes". */
  readonly instruction: string;
  readonly score: SessionScore;
  /** The pitch that answered a one-note item; undefined for longer items, whose answers are in `answerSlots`. */
  readonly answeredPitch: Pitch | undefined;
  /** One per expected note: the degree of the pitch played into the slot, or undefined while empty. */
  readonly answerSlots: readonly (ScaleDegree | undefined)[];
  /** One per expected note once the item is answered; empty before. */
  readonly noteResults: readonly NoteResult[];
  readonly litPitches: ReadonlySet<Pitch>;
  readonly isAnswered: boolean;
  readonly answeredCorrectly: boolean;
  readonly hasStarted: boolean;
  readonly isFinished: boolean;
  readonly questionCount: number | null;
  readonly questionNumber: number;
  /** The finished session's record; undefined until it finishes, or if nothing was answered. */
  readonly sessionRecord: SessionRecord | undefined;
  /** The course the session practises; undefined in free practice. */
  readonly course: Course | undefined;
  /** The course exercise the current item comes from; undefined in free practice. */
  readonly courseExercise: Exercise | undefined;
  /** Whether the current item comes from a stretch exercise, one step harder than the learner's frontier. */
  readonly isStretch: boolean;
  /** The courses the session passed. */
  readonly passedCourses: readonly Course[];
  /** The exercises the session's attempts newly mastered. */
  readonly masteredExercises: readonly Exercise[];
  start(): Promise<void>;
  next(): void;
  end(): void;
  reset(): void;
  replayContext(): void;
  /** Leaving the Practice tab silences the session, drone included; coming back sounds the question's drone again. */
  setShown(isShown: boolean): void;
  replayNote(): void;
  replayArpeggio(): void;
  answer(pitch: Pitch): void;
}

export type { DegreeRecord, SessionOutcome };
