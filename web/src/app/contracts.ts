import type {
  Lesson,
  Course,
  CourseProgress,
  DegreeRecord,
  Exercise,
  ExerciseTypeID,
  IntroductionID,
  Item,
  MasteryProgress,
  NoteResult,
  NoteEvent,
  NoteSet,
  Pitch,
  PracticeSettings,
  PresetNote,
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
  /** The courses the learner can choose from, in the picker's order. */
  readonly courses: readonly Course[];
  readonly course: Course;
  readonly courseProgress: CourseProgress;
  /** The first lesson not yet passed; undefined once every lesson is passed. */
  readonly suggestedLesson: Lesson | undefined;
  /** The lesson a path session practises: the one chosen from the list, else the suggested one. */
  readonly selectedLesson: Lesson;
  updateSettings(changes: Partial<PracticeSettings>): void;
  setPracticeMode(mode: PracticeMode): void;
  /**
   * Switches course, keeping each course's progress and adding what the session history already shows
   * mastered; the selection follows its suggested lesson.
   */
  selectCourse(id: string): void;
  /** Choosing the suggested lesson makes the selection follow the suggestion again. */
  selectLesson(id: string): void;
  /** Whether the learner has met the exercise type, or way of asking, before: dismissed its introduction, or has an attempt of it. */
  isExerciseTypeIntroduced(type: IntroductionID): boolean;
  /** Dismisses the one-line introduction for good. */
  markExerciseTypeIntroduced(type: IntroductionID): void;
  /** How the exercise stands against the mastery rule, in the learner's time zone. */
  masteryProgress(exercise: Exercise): MasteryProgress;
  /** Adds a custom set, or replaces the one with the same id, and selects it. */
  saveNoteSet(noteSet: NoteSet): void;
  /** Removes a custom set; if it was selected, Do, Mi, Sol is selected instead. */
  deleteNoteSet(id: string): void;
  record(expected: ScaleDegree, answered: ScaleDegree): void;
  /** Adds a finished session to the history and saves it; returns the lessons it newly passes and exercises it masters. */
  recordSession(record: SessionRecord): SessionOutcome;
  /** Clears the lifetime statistics, the session history and the course progress. */
  resetStatistics(): void;
}

/** A note of the melody as the answer slots show it: given, or a blank the learner fills in (`blank` indexes `answerSlots`). */
export type MelodySlot = { readonly given: PresetNote; readonly blank?: undefined } | { readonly given?: undefined; readonly blank: number };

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
  /** One per note heard, in order; for plain dictation every one is a blank. */
  readonly melodySlots: readonly MelodySlot[];
  /** The position in the melody sounding now, lit in the slots; undefined between notes. */
  readonly playingSlot: number | undefined;
  /** Whether the melody's prompt, replay or feedback is playing, the key context before it included. */
  readonly isMelodyPlaying: boolean;
  /**
   * Whether a new key is being introduced, from its first context to the end of its I arpeggio. The question isn't
   * shown or answered until then; a replay ends the introduction early.
   */
  readonly isIntroducingKey: boolean;
  /** For a melody with notes filled in, the slot whose key the learner plays next; undefined once answered. */
  readonly waitingSlot: number | undefined;
  readonly litPitches: ReadonlySet<Pitch>;
  readonly isAnswered: boolean;
  readonly answeredCorrectly: boolean;
  readonly hasStarted: boolean;
  readonly isFinished: boolean;
  readonly questionCount: number | null;
  readonly questionNumber: number;
  /** The finished session's record; undefined until it finishes, or if nothing was answered. */
  readonly sessionRecord: SessionRecord | undefined;
  /** The lesson the session practises; undefined in free practice. */
  readonly lesson: Lesson | undefined;
  /** The lesson exercise the current item comes from; undefined in free practice. */
  readonly lessonExercise: Exercise | undefined;
  /** Whether the current item comes from a stretch exercise, one step harder than the learner's frontier. */
  readonly isStretch: boolean;
  /** The lessons the session passed. */
  readonly passedLessons: readonly Lesson[];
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
  /** Plays a given note of the melody, or any once answered. */
  playSlot(position: number): void;
  answer(pitch: Pitch): void;
}

export type { DegreeRecord, SessionOutcome };
