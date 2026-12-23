import type { Course } from "./lesson";
import { scaleDegrees } from "./scaleDegrees";

/**
 * In the order the course picker lists them, which shows only with two or more. The first is the default, for new
 * learners and when the saved choice is no longer built in.
 */
export const builtInCourses: readonly Course[] = [scaleDegrees];
