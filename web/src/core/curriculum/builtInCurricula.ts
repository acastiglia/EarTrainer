import type { Curriculum } from "./course";
import { scaleDegrees } from "./scaleDegrees";

/**
 * In the order the curriculum picker lists them, which shows only with two or more. The first is the default, for new
 * learners and when the saved choice is no longer built in.
 */
export const builtInCurricula: readonly Curriculum[] = [scaleDegrees];
