import type { ExerciseType, ExerciseTypeID, Item, ItemResult, NoteEvent, Pitch, Planner, PromptOptions } from "../core";

/** An exercise type with the parameters of the current item, so the session needn't know either. */
export interface ActiveExercise {
  type: ExerciseTypeID;
  instruction: string;
  identity: string;
  difficulty: number;
  next(planner: Planner): Item;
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
    next: (planner) => planner.next(type, params),
    promptEvents: (item, options) => type.promptEvents(item, params, options),
    replayEvents: (item, noteDuration) => type.replayEvents(item, params, noteDuration),
    feedbackEvents: (item, noteDuration) => type.feedbackEvents(item, params, noteDuration),
    grade: (item, answers) => type.grade(item, answers),
  };
}
