import type { ExerciseTypeID } from "../exercises/exerciseType";
import { dictation, maxIntervalOf, missingCount, namesGiven } from "../exercises/dictation";
import type { DictationParams } from "../exercises/dictation";
import type { PresetNote } from "../labels";
import type { NoteSet } from "../noteSet";
import type { ScaleDegree } from "../scaleDegree";

interface ExerciseOf<Type extends ExerciseTypeID, Params> {
  /** Unique within its course. */
  readonly id: string;
  readonly type: Type;
  readonly params: Params;
  /** 1 (easiest) to 5. */
  readonly difficulty: number;
  /** A course can't be passed until its core exercises are mastered. */
  readonly core: boolean;
}

/**
 * An exercise type with its parameters and a difficulty, as used in a course. One type for now; another joins as
 * `| ExerciseOf<"sing", SingParams>`, with a case in each switch below.
 */
export type Exercise = ExerciseOf<"dictation", DictationParams>;

/** The exercise type's identity of the exercise's parameters, shared by every course and free practice. */
export function exerciseIdentityOf(exercise: Exercise): string {
  switch (exercise.type) {
    case "dictation":
      return dictation.identity(exercise.params);
  }
}

/** The degrees an item of the exercise can ask for. */
export function exerciseDegrees(exercise: Exercise): readonly ScaleDegree[] {
  switch (exercise.type) {
    case "dictation":
      return dictation.degrees(exercise.params);
  }
}

/** The exercise type's starting difficulty for the exercise's parameters, which a course may override. */
export function exerciseDefaultDifficulty(exercise: Exercise): number {
  switch (exercise.type) {
    case "dictation":
      return dictation.defaultDifficulty(exercise.params);
  }
}

/** What the learner is asked to do, such as "Play the 3 notes". */
export function exerciseInstruction(exercise: Exercise): string {
  switch (exercise.type) {
    case "dictation":
      return dictation.instruction(exercise.params);
  }
}

/** The exercise's tones, and its type with every other parameter that changes what is heard. */
export function splitExerciseTones(exercise: Exercise): { tones: NoteSet; otherParams: string } {
  switch (exercise.type) {
    case "dictation": {
      const { tones, length, context, cadenceFrequency, range } = exercise.params;
      // The widest leap doesn't apply to one note.
      const missing = missingCount(exercise.params);
      const fill = missing === undefined ? [] : [`fill${missing}`, ...(namesGiven(exercise.params) ? ["named"] : [])];
      const melody = length === 1 ? [] : [`leap${maxIntervalOf(exercise.params)}`, ...fill];
      return { tones, otherParams: [exercise.type, length, ...melody, context, cadenceFrequency, range].join("|") };
    }
  }
}

export interface MelodyExerciseOptions {
  context?: DictationParams["context"];
  cadenceFrequency?: DictationParams["cadenceFrequency"];
  range?: DictationParams["range"];
  /** Whether the feedback resolves to do; on by default. */
  resolve?: boolean;
  /** How many notes the learner fills in, the rest filled in for them; every note if unset. */
  missing?: number;
  /** With `missing`, whether the given notes are named from the start; off by default. */
  nameGiven?: boolean;
  core?: boolean;
}

/**
 * A melody of `length` of `tones`, leaps up to an octave, at its starting difficulty. Its id says what it asks:
 * "dictation1", "dictation1Drone", "dictation3", "dictation3Fill1", "dictation3Fill1Named",
 * "dictation3NoResolve". By default after a cadence every question, from one octave, resolving to do, not core.
 */
export function melodyExercise(tones: NoteSet, length: number, options: MelodyExerciseOptions = {}): Exercise {
  const { context = "cadence", cadenceFrequency = "every", range = "oneOctave", resolve = true, missing, nameGiven = false, core = false } = options;
  const params: DictationParams = {
    tones,
    length,
    context,
    cadenceFrequency,
    range,
    ...(resolve ? {} : { resolve }),
    ...(missing === undefined ? {} : { missing }),
    ...(nameGiven && missing !== undefined ? { nameGiven } : {}),
  };
  const fill = missing === undefined ? "" : `Fill${missing}${namesGiven(params) ? "Named" : ""}`;
  const id = `dictation${length}${fill}${context === "drone" ? "Drone" : ""}${resolve ? "" : "NoResolve"}`;
  return { id, type: "dictation", params, difficulty: dictation.defaultDifficulty(params), core };
}

/**
 * The degrees first met in `course`: those of its new tones that it has in no other octave. Upper do is a new tone of
 * a course that already has do, but not a new degree, so it doesn't make do weigh more.
 */
export function newDegrees(course: Course): ScaleDegree[] {
  const isNew = (note: PresetNote) => course.newTones.some(({ degree, octave }) => degree === note.degree && octave === note.octave);
  const degrees = course.newTones.map(({ degree }) => degree);
  return [...new Set(degrees)].filter((degree) => course.tones.notes.filter((note) => note.degree === degree).every(isNew));
}

export interface PassRule {
  /** The sum of the difficulties of mastered exercises needed. */
  readonly points: number;
}

/** A learning objective, the tones it works with, the exercises that serve it and how it is passed. */
export interface Course {
  readonly id: string;
  readonly title: string;
  /** One sentence for the course card. */
  readonly objective: string;
  /** The tones the course works with. */
  readonly tones: NoteSet;
  /** The tones first met in this course, in pitch order. */
  readonly newTones: readonly PresetNote[];
  readonly exercises: readonly Exercise[];
  readonly pass: PassRule;
  /** Items in a row from one exercise; the curriculum's if unset. */
  readonly blockLength?: number;
}

/** A heading that groups courses, for display only. */
export interface CurriculumUnit {
  readonly title: string;
  readonly courseIDs: readonly string[];
}

/** How the planner weighs an exercise of a course by the learner's standing on it. */
export type ExerciseStatus = "frontier" | "stretch" | "tooHard" | "needsReview" | "masteredStale" | "masteredRecent";

/** A teaching method's planner defaults. */
export interface PlannerSettings {
  readonly blockLength: number;
  readonly statusWeights: Readonly<Record<ExerciseStatus, number>>;
  readonly weakDegreeWeight: number;
  readonly newToneWeight: number;
  /** No degree is more than this many times as likely as the least likely one. */
  readonly maxDegreeWeightRatio: number;
}

/** The curriculum proposal's starting values, to evaluate in testing. */
export const defaultPlannerSettings: PlannerSettings = {
  blockLength: 5,
  statusWeights: { frontier: 4, stretch: 1, tooHard: 0, needsReview: 2, masteredStale: 1, masteredRecent: 0.5 },
  weakDegreeWeight: 1.5,
  newToneWeight: 2,
  maxDegreeWeightRatio: 3,
};

/** An ordered list of courses, grouped into units, with a teaching method's planner settings. */
export interface Curriculum {
  readonly id: string;
  readonly title: string;
  /** What the method is and who it suits. */
  readonly description: string;
  readonly units: readonly CurriculumUnit[];
  readonly courses: readonly Course[];
  readonly planner: PlannerSettings;
}

export function courseInCurriculum(curriculum: Curriculum, id: string): Course | undefined {
  return curriculum.courses.find((course) => course.id === id);
}

export function coreExercises(course: Course): Exercise[] {
  return course.exercises.filter(({ core }) => core);
}
