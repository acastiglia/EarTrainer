import { dictation, identify } from "../core";
import type { Exercise, ExerciseType, ExerciseTypeID, Item, ItemResult, NoteEvent, Pitch, Planner, PromptOptions, ScaleDegree } from "../core";

/** An exercise type with the parameters of the current item, so the session needn't know either. */
export interface ActiveExercise {
  type: ExerciseTypeID;
  instruction: string;
  identity: string;
  difficulty: number;
  degrees: readonly ScaleDegree[];
  /** `baseWeights` are the degree weights before the planner's repeat weight. */
  next(planner: Planner, baseWeights: ReadonlyMap<ScaleDegree, number>): Item;
  promptEvents(item: Item, options: PromptOptions): NoteEvent[];
  replayEvents(item: Item, noteDuration: number): NoteEvent[];
  feedbackEvents(item: Item, noteDuration: number): NoteEvent[];
  grade(item: Item, answers: readonly Pitch[]): ItemResult;
}

export function activeExercise<Params>(type: ExerciseType<Params>, params: Params): ActiveExercise {
  return {
    type: type.id,
    instruction: type.instruction(params),
    identity: type.identity(params),
    difficulty: type.defaultDifficulty(params),
    degrees: type.degrees(params),
    next: (planner, baseWeights) => planner.next(type, params, baseWeights),
    promptEvents: (item, options) => type.promptEvents(item, params, options),
    replayEvents: (item, noteDuration) => type.replayEvents(item, params, noteDuration),
    feedbackEvents: (item, noteDuration) => type.feedbackEvents(item, params, noteDuration),
    grade: (item, answers) => type.grade(item, answers),
  };
}

/** A course's exercise, at the difficulty the course gives it. */
export function courseActiveExercise(exercise: Exercise): ActiveExercise {
  switch (exercise.type) {
    case "identify":
      return { ...activeExercise(identify, exercise.params), difficulty: exercise.difficulty };
    case "dictation":
      return { ...activeExercise(dictation, exercise.params), difficulty: exercise.difficulty };
  }
}
