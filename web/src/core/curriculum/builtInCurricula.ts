import { classicLevels } from "./classicLevels";
import type { Curriculum } from "./course";
import { scaleDegrees } from "./scaleDegrees";

/** In the order the curriculum picker lists them; the first is the default for new learners. */
export const builtInCurricula: readonly Curriculum[] = [scaleDegrees, classicLevels];

export const defaultCurriculum: Curriculum = scaleDegrees;

export function builtInCurriculum(id: string): Curriculum | undefined {
  return builtInCurricula.find((curriculum) => curriculum.id === id);
}
