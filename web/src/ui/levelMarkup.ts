import { coreExercises, exerciseIdentityOf, isCoursePassed, isExerciseMastered, masteryRule, missingCount, namesGiven, needsReview, solfege } from "../core";
import type { Course, Curriculum, DegreeLabelStyle, Exercise, MasteryProgress, PresetNote } from "../core";
import type { AppModelApi } from "../app/contracts";
import { escapeHtml } from "./html";
import { degreeName } from "./sessionSummary";

type CourseStatus = "passed" | "suggested" | "notPassed";

const statusText: Record<CourseStatus, { symbol: string; words: string }> = {
  passed: { symbol: "✓", words: "Passed" },
  suggested: { symbol: "→", words: "Suggested" },
  notPassed: { symbol: "○", words: "Not yet passed" },
};

/** Where the learner stands on one exercise of a course, as the course card shows it. */
export type ExerciseProgressStatus = "new" | "learning" | "mastered" | "needsReview";

const exerciseStatusText: Record<ExerciseProgressStatus, string> = {
  new: "New",
  learning: "Learning",
  mastered: "Mastered",
  needsReview: "Needs review",
};

const hidden = (text: string): string => `<span class="visually-hidden">${escapeHtml(text)}</span>`;

const shown = (text: string): string => `<span aria-hidden="true">${escapeHtml(text)}</span>`;

/** Rounded down, so a shown percentage never meets a rule the whole-percent comparison doesn't. */
const unlockPercent = (accuracy: number): string => `${Math.floor(accuracy * 100)}%`;

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function courseNumber(curriculum: Curriculum, course: Course): number {
  return curriculum.courses.indexOf(course) + 1;
}

/** "Course 2 · Mi". */
export function courseTitle(curriculum: Curriculum, course: Course): string {
  return `Course ${courseNumber(curriculum, course)} · ${course.title}`;
}

/**
 * A short name for the exercise in a course's list, by what it asks: "1 note", "1 note · drone", "3 notes", "Fill in 1
 * of 3", "Fill in 1 of 3 · named".
 */
export function exerciseName(exercise: Exercise): string {
  switch (exercise.type) {
    case "dictation": {
      const { length, context, resolve = true } = exercise.params;
      const missing = missingCount(exercise.params);
      const what = missing === undefined ? `${length} ${length === 1 ? "note" : "notes"}` : `Fill in ${missing} of ${length}`;
      const named = namesGiven(exercise.params) ? " · named" : "";
      return `${what}${named}${context === "drone" ? " · drone" : ""}${resolve ? "" : " · no resolution"}`;
    }
  }
}

export function exerciseProgressStatus(model: AppModelApi, exercise: Exercise): ExerciseProgressStatus {
  const progress = model.curriculumProgress;
  if (isExerciseMastered(progress, exercise)) return needsReview(progress, exercise, model.sessionHistory) ? "needsReview" : "mastered";
  return model.masteryProgress(exercise).attempts > 0 ? "learning" : "new";
}

/** The sum of the difficulties of the course's mastered exercises, up to its points. */
export function coursePoints(model: AppModelApi, course: Course): number {
  const earned = course.exercises
    .filter((exercise) => isExerciseMastered(model.curriculumProgress, exercise))
    .reduce((sum, { difficulty }) => sum + difficulty, 0);
  return Math.min(earned, course.pass.points);
}

/**
 * The exercise whose mastery checks the card shows: the first core exercise not mastered, else the easiest exercise
 * not mastered; none once the course is passed or every exercise is mastered.
 */
function focusExercise(model: AppModelApi, course: Course): Exercise | undefined {
  const progress = model.curriculumProgress;
  if (isCoursePassed(progress, course)) return undefined;
  const unmastered = course.exercises.filter((exercise) => !isExerciseMastered(progress, exercise));
  const core = unmastered.find(({ core }) => core);
  if (core) return core;
  const easiest = Math.min(...unmastered.map(({ difficulty }) => difficulty));
  return unmastered.find(({ difficulty }) => difficulty === easiest);
}

function courseStatus(model: AppModelApi, course: Course): CourseStatus {
  if (isCoursePassed(model.curriculumProgress, course)) return "passed";
  return course === model.suggestedCourse ? "suggested" : "notPassed";
}

const isNewNote = (course: Course, { degree, octave }: PresetNote): boolean =>
  course.newTones.some((note) => note.degree === degree && note.octave === octave);

/** "Do", or "Do′" read as "Upper do"; a new note gets a dot, read as "new". */
function noteMarkup(course: Course, note: PresetNote): string {
  const name = capitalized(solfege(note.degree));
  const label = note.octave === 0 ? escapeHtml(name) : shown(`${name}′`) + hidden(`Upper ${solfege(note.degree)}`);
  return isNewNote(course, note) ? `${label}${shown("•")}${hidden(", new")}` : label;
}

function noteChipsMarkup(course: Course): string {
  const chips = course.tones.notes
    .map((note) => `<li class="note-chip${isNewNote(course, note) ? " new" : ""}">${noteMarkup(course, note)}</li>`)
    .join("");
  return `<ul class="note-chips" aria-label="Notes">${chips}</ul>`;
}

/** Filled dots for the difficulty, out of 5. */
function difficultyMarkup({ difficulty }: Exercise): string {
  const dots = "●".repeat(difficulty) + "○".repeat(Math.max(0, 5 - difficulty));
  return `<span class="difficulty" role="img" aria-label="Difficulty ${difficulty} of 5">${dots}</span>`;
}

function unlockRow(title: string, value: string, isMet: boolean): string {
  const mark = isMet ? ` ${shown("✓")}${hidden(", met")}` : "";
  return `<div class="row"><dt>${escapeHtml(title)}</dt><dd>${value}${mark}</dd></div>`;
}

const needed = (text: string): string => ` <span class="needed">(${escapeHtml(text)})</span>`;

function unlockRowsMarkup(progress: MasteryProgress, styles: readonly DegreeLabelStyle[]): string {
  const rule = masteryRule;
  const { overallAccuracy, weakestDegree: weakest } = progress;
  const notYet = shown("—") + hidden("none yet");
  const overall = overallAccuracy === undefined ? notYet : unlockPercent(overallAccuracy);
  const weakestScore = weakest.accuracy === undefined ? notYet : unlockPercent(weakest.accuracy);
  return (
    `<dl class="group unlock-rows">` +
    unlockRow(`Last ${rule.attempts} answers`, `${progress.attempts} of ${rule.attempts}`, progress.hasEnoughAttempts) +
    unlockRow("Overall", overall + needed(`${rule.overallPercent}% needed`), progress.isOverallMet) +
    unlockRow(
      "Weakest degree",
      `${escapeHtml(degreeName(styles, weakest.degree))} ${weakestScore}` + needed(`${rule.degreePercent}% needed`),
      progress.isEveryDegreeMet,
    ) +
    unlockRow("Days", `${progress.days} of ${rule.days}`, progress.hasEnoughDays) +
    `</dl>`
  );
}

/**
 * What mastering the course's focus exercise takes and where the learner stands, or that the course is passed, as
 * the end of a session shows it.
 */
export function unlockMarkup(model: AppModelApi, course: Course): string {
  if (isCoursePassed(model.curriculumProgress, course)) {
    return `<p class="level-passed">${shown("✓ ")}Passed</p>`;
  }
  const exercise = focusExercise(model, course) ?? coreExercises(course)[0];
  const name = course.exercises.length > 1 ? `: ${exerciseName(exercise)}` : "";
  const heading = `<h3 class="unlock-heading">To pass Course ${courseNumber(model.curriculum, course)}${escapeHtml(name)}</h3>`;
  return heading + unlockRowsMarkup(model.masteryProgress(exercise), model.settings.labelStyles);
}

/** One check: "12 of 30 answers", with a mark when it is met. */
function checkMarkup(text: string, isMet: boolean): string {
  return `<span class="check${isMet ? " met" : ""}">${text}${isMet ? `${shown(" ✓")}${hidden(", met")}` : ""}</span>`;
}

/** The mastery checks of one exercise on a line or two, for the course card. */
function masteryLineMarkup(progress: MasteryProgress, styles: readonly DegreeLabelStyle[]): string {
  const rule = masteryRule;
  const { overallAccuracy, weakestDegree: weakest } = progress;
  const notYet = shown("—") + hidden("none yet");
  const overall = overallAccuracy === undefined ? notYet : unlockPercent(overallAccuracy);
  const weakestScore = weakest.accuracy === undefined ? notYet : unlockPercent(weakest.accuracy);
  const weakestName = escapeHtml(degreeName(styles, weakest.degree));
  const checks = [
    checkMarkup(`${progress.attempts} of ${rule.attempts} answers`, progress.hasEnoughAttempts),
    checkMarkup(`${overall} overall <span class="needed">(${rule.overallPercent}%)</span>`, progress.isOverallMet),
    checkMarkup(`weakest ${weakestName} ${weakestScore} <span class="needed">(${rule.degreePercent}%)</span>`, progress.isEveryDegreeMet),
    checkMarkup(`${progress.days} of ${rule.days} days`, progress.hasEnoughDays),
  ];
  return `<p class="mastery-line">${hidden("To master: ")}${checks.join(shown(" · "))}</p>`;
}

function exerciseRowMarkup(model: AppModelApi, exercise: Exercise, focus: Exercise | undefined): string {
  const status = exerciseProgressStatus(model, exercise);
  const core = exercise.core ? `${shown(" ★")}${hidden(", required")}` : "";
  const detail = exercise === focus ? masteryLineMarkup(model.masteryProgress(exercise), model.settings.labelStyles) : "";
  return (
    `<li class="exercise-row ${status}"><div class="exercise-main">` +
    `<span class="exercise-name">${escapeHtml(exerciseName(exercise))}${core}</span>` +
    difficultyMarkup(exercise) +
    `<span class="exercise-status">${exerciseStatusText[status]}</span></div>${detail}</li>`
  );
}

/** The course's exercises with their difficulty and status, the points toward passing and the focus exercise's checks. */
function courseExercisesMarkup(model: AppModelApi, course: Course): string {
  const isPassed = isCoursePassed(model.curriculumProgress, course);
  const focus = focusExercise(model, course);
  const standing = isPassed
    ? `<span class="course-points passed">${shown("✓ ")}Passed</span>`
    : `<span class="course-points">${coursePoints(model, course)} of ${course.pass.points} ${course.pass.points === 1 ? "point" : "points"}</span>`;
  const rows = course.exercises.map((exercise) => exerciseRowMarkup(model, exercise, focus)).join("");
  return (
    `<div class="group course-exercises"><div class="exercises-heading">` +
    `<span>Exercises${course.exercises.length > 1 ? ` <span class="core-legend">${shown("★")} required</span>` : ""}</span>` +
    `${standing}</div><ul class="exercise-list" aria-label="Exercises">${rows}</ul></div>`
  );
}

/**
 * The selected course on the start card: its curriculum and place in it, its objective and notes, and each exercise
 * with its difficulty, status and the points toward passing.
 */
export function levelCardMarkup(model: AppModelApi): string {
  const course = model.selectedCourse;
  const curriculum = model.curriculum;
  return (
    `<div class="level-card course-card">` +
    `<p class="level-path">${escapeHtml(curriculum.title)} · ` +
    `<button class="link-button inline-link" data-action="show-levels">All courses ›</button></p>` +
    `<h3 class="level-position">${escapeHtml(courseTitle(curriculum, course))}</h3>` +
    (course.objective ? `<p class="course-objective">${escapeHtml(course.objective)}</p>` : "") +
    noteChipsMarkup(course) +
    courseExercisesMarkup(model, course) +
    `</div>`
  );
}

function courseRowMarkup(model: AppModelApi, course: Course): string {
  const status = courseStatus(model, course);
  const { symbol, words } = statusText[status];
  const isSelected = course === model.selectedCourse;
  const notes = course.tones.notes.map((note) => noteMarkup(course, note)).join(" ");
  return (
    `<li><button class="row level-row ${status}${isSelected ? " selected" : ""}" data-action="select-level" ` +
    `data-level="${escapeHtml(course.id)}"${isSelected ? ` aria-current="true"` : ""}>` +
    `<span class="level-symbol" aria-hidden="true">${symbol}</span>` +
    `<span class="level-text"><span class="level-row-title">${escapeHtml(courseTitle(model.curriculum, course))}</span>` +
    `<span class="level-row-notes">${notes}</span></span>` +
    `<span class="level-status"><span>${words}</span>${isSelected ? `<span class="level-selected">Selected</span>` : ""}</span>` +
    `</button></li>`
  );
}

/** Each curriculum with its description; choosing one switches to it, keeping each one's progress. */
function curriculumPickerMarkup(model: AppModelApi): string {
  const options = model.curricula
    .map((curriculum) => {
      const isSelected = curriculum === model.curriculum;
      return (
        `<button class="curriculum-option${isSelected ? " selected" : ""}" role="radio" aria-checked="${isSelected}" ` +
        `data-action="select-curriculum" data-curriculum="${escapeHtml(curriculum.id)}">` +
        `<span class="curriculum-title">${escapeHtml(curriculum.title)}</span>` +
        `<span class="curriculum-description">${escapeHtml(curriculum.description)}</span></button>`
      );
    })
    .join("");
  return `<div class="curriculum-picker" role="radiogroup" aria-label="Curriculum">${options}</div>`;
}

/** The curriculum picker, then every course of the curriculum under its unit's heading, with its status. */
export function levelListMarkup(model: AppModelApi): string {
  const curriculum = model.curriculum;
  const listed = new Set(curriculum.units.flatMap(({ courseIDs }) => courseIDs));
  const groups = [
    ...curriculum.units.map(({ title, courseIDs }) => ({ title, courses: curriculum.courses.filter(({ id }) => courseIDs.includes(id)) })),
    { title: "", courses: curriculum.courses.filter(({ id }) => !listed.has(id)) },
  ].filter(({ courses }) => courses.length > 0);
  const units = groups
    .map(
      ({ title, courses }) =>
        (title ? `<h3 class="unit-title">${escapeHtml(title)}</h3>` : "") +
        `<ol class="group" aria-label="${escapeHtml(title || "Courses")}">` +
        courses.map((course) => courseRowMarkup(model, course)).join("") +
        `</ol>`,
    )
    .join("");
  return (
    `<section class="level-list"><div class="level-list-header">` +
    `<button class="back-button" data-action="hide-levels">‹ Practice</button>` +
    `<h2>Curriculum</h2></div>` +
    curriculumPickerMarkup(model) +
    `<p class="level-list-hint">Doing the courses in order is recommended, but you can practise any of them.</p>` +
    units +
    `</section>`
  );
}

const passedMarkup = (curriculum: Curriculum, course: Course): string =>
  `<p class="level-result">${shown("✓ ")}${escapeHtml(courseTitle(curriculum, course))} passed</p>`;

/**
 * The courses a session passed: the highest one by name, and the earlier ones as a short list, for example
 * "Also marked passed: Courses 1–5".
 */
function passedSummaryMarkup(curriculum: Curriculum, passedCourses: readonly Course[]): string {
  const highest = passedCourses.at(-1);
  if (!highest) return "";
  const earlier = passedCourses.slice(0, -1).map((course) => courseNumber(curriculum, course));
  if (earlier.length === 0) return passedMarkup(curriculum, highest);
  const label = earlier.length === 1 ? `Course ${earlier[0]}` : `Courses ${numberRanges(earlier)}`;
  return passedMarkup(curriculum, highest) + `<p class="earlier-passed">Also marked passed: ${label}</p>`;
}

/** Ascending numbers as ranges: [1, 2, 3, 5] → "1–3, 5". */
function numberRanges(numbers: readonly number[]): string {
  const ranges: string[] = [];
  let start = numbers[0];
  for (let index = 1; index <= numbers.length; index++) {
    const previous = numbers[index - 1];
    if (numbers[index] === previous + 1) continue;
    ranges.push(start === previous ? `${start}` : `${start}–${previous}`);
    start = numbers[index];
  }
  return ranges.join(", ");
}

/**
 * The exercises a session newly mastered, by name, with the number of the first course that has it when that isn't
 * the session's course: "Mastered: 1 note, 2 notes".
 */
function masteredSummaryMarkup(curriculum: Curriculum, course: Course | undefined, mastered: readonly Exercise[]): string {
  if (mastered.length === 0) return "";
  const hasIdentity = (exercises: readonly Exercise[], identity: string) => exercises.some((other) => exerciseIdentityOf(other) === identity);
  const names = mastered.map((exercise) => {
    const identity = exerciseIdentityOf(exercise);
    const home = curriculum.courses.find(({ exercises }) => hasIdentity(exercises, identity));
    const isInCourse = course !== undefined && hasIdentity(course.exercises, identity);
    const where = isInCourse || !home ? "" : ` (Course ${courseNumber(curriculum, home)})`;
    return `<li>${escapeHtml(exerciseName(exercise) + where)}</li>`;
  });
  return `<div class="mastered-exercises"><span>Mastered:</span><ul aria-label="Newly mastered">${names.join("")}</ul></div>`;
}

/**
 * At the end of a session: the courses it passed, the exercises it mastered and, on the path, the next suggested
 * course, or what passing the course practised still takes.
 */
export function levelSummaryMarkup(
  model: AppModelApi,
  course: Course | undefined,
  passedCourses: readonly Course[],
  masteredExercises: readonly Exercise[] = [],
): string {
  const curriculum = model.curriculum;
  const passed = passedSummaryMarkup(curriculum, passedCourses) + masteredSummaryMarkup(curriculum, course, masteredExercises);
  if (!course) return passed;
  if (passedCourses.includes(course)) {
    const next = model.suggestedCourse;
    const nextText = next ? `Next: ${courseTitle(curriculum, next)}` : "Every course passed";
    return passed + `<p class="next-level">${escapeHtml(nextText)}</p>`;
  }
  return passed + `<div class="level-card">${unlockMarkup(model, course)}</div>`;
}
