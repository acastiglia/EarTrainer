import { dictation, namesGiven } from "../core";
import type { DictationParams, Exercise, ExerciseType, ExerciseTypeID, Item, ItemResult, NoteEvent, Pitch, Planner, PromptOptions, ScaleDegree } from "../core";

/** An exercise type with the parameters of the current item, so the session needn't know either. */
export interface ActiveExercise {
  type: ExerciseTypeID;
  instruction: string;
  identity: string;
  difficulty: number;
  degrees: readonly ScaleDegree[];
  /** Whether given notes of a melody with notes filled in are named before the answer. */
  nameGiven: boolean;
  /** `baseWeights` are the degree weights before the planner's repeat weight. */
  next(planner: Planner, baseWeights: ReadonlyMap<ScaleDegree, number>): Item;
  promptEvents(item: Item, options: PromptOptions): NoteEvent[];
  replayEvents(item: Item, noteDuration: number): NoteEvent[];
  feedbackEvents(item: Item, noteDuration: number, rightLastPitch?: Pitch): NoteEvent[];
  grade(item: Item, answers: readonly Pitch[]): ItemResult;
}

export function activeExercise<Params>(type: ExerciseType<Params>, params: Params): ActiveExercise {
  return {
    type: type.id,
    instruction: type.instruction(params),
    identity: type.identity(params),
    difficulty: type.defaultDifficulty(params),
    degrees: type.degrees(params),
    nameGiven: false,
    next: (planner, baseWeights) => planner.next(type, params, baseWeights),
    promptEvents: (item, options) => type.promptEvents(item, params, options),
    replayEvents: (item, noteDuration) => type.replayEvents(item, params, noteDuration),
    feedbackEvents: (item, noteDuration, rightLastPitch) => type.feedbackEvents(item, params, noteDuration, rightLastPitch),
    grade: (item, answers) => type.grade(item, answers),
  };
}

/** A dictation exercise, with whether it names the given notes of a melody with notes filled in. */
export function activeDictation(params: DictationParams): ActiveExercise {
  return { ...activeExercise(dictation, params), nameGiven: namesGiven(params) };
}

/** A course's exercise, at the difficulty the course gives it. */
export function courseActiveExercise(exercise: Exercise): ActiveExercise {
  switch (exercise.type) {
    case "dictation":
      return { ...activeDictation(exercise.params), difficulty: exercise.difficulty };
  }
}
