import {
  coreExercises,
  coursePassFraction,
  exerciseIdentityOf,
  focusExercise,
  isCoursePassed,
  isExerciseMastered,
  masteryFraction,
  masteryRule,
  missingCount,
  needsReview,
  solfege,
} from "../core";
import type { Course, Curriculum, DegreeLabelStyle, Exercise, MasteryProgress, PresetNote } from "../core";
import type { AppModelApi } from "../app/contracts";
import { explainThisMarkup, infoButtonMarkup } from "./explainThisMarkup";
import {
  exerciseRowName,
  glossary,
  glossaryButtonName,
  masteredExplanation,
  masteryChecks,
  needsReviewExplanation,
  passProgressName,
  passProgressText,
  stretchExplanation,
  termsIn,
  toPassButtonName,
  toPassExplanation,
  unlockPercent,
} from "./explanations";
import type { GlossaryEntry } from "./explanations";
import { escapeHtml } from "./html";
import { masteryRingMarkup } from "./masteryRing";
import { degreeName } from "./sessionSummary";

type CourseStatus = "passed" | "suggested" | "notPassed";

const statusSymbols: Record<CourseStatus, string> = { passed: "✓", suggested: "→", notPassed: "○" };

/** Where the learner stands on one exercise of a course, as the course card shows it. */
export type ExerciseProgressStatus = "new" | "learning" | "mastered" | "needsReview";

const hidden = (text: string): string => `<span class="visually-hidden">${escapeHtml(text)}</span>`;

const shown = (text: string): string => `<span aria-hidden="true">${escapeHtml(text)}</span>`;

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
 * of 3".
 */
export function exerciseName(exercise: Exercise): string {
  switch (exercise.type) {
    case "dictation": {
      const { length, context, resolve = true } = exercise.params;
      const missing = missingCount(exercise.params);
      const what = missing === undefined ? `${length} ${length === 1 ? "note" : "notes"}` : `Fill in ${missing} of ${length}`;
      return `${what}${context === "drone" ? " · drone" : ""}${resolve ? "" : " · no resolution"}`;
    }
  }
}

export function exerciseProgressStatus(model: AppModelApi, exercise: Exercise): ExerciseProgressStatus {
  const progress = model.curriculumProgress;
  if (isExerciseMastered(progress, exercise)) return needsReview(progress, exercise, model.sessionHistory) ? "needsReview" : "mastered";
  return model.masteryProgress(exercise).attempts > 0 ? "learning" : "new";
}

function courseStatus(model: AppModelApi, course: Course): CourseStatus {
  if (isCoursePassed(model.curriculumProgress, course)) return "passed";
  return course === model.suggestedCourse ? "suggested" : "notPassed";
}

const isNewNote = (course: Course, { degree, octave }: PresetNote): boolean =>
  course.newTones.some((note) => note.degree === degree && note.octave === octave);

/** "Do", or "Do′" read as "Upper do". */
function noteMarkup({ degree, octave }: PresetNote): string {
  const name = capitalized(solfege(degree));
  return octave === 0 ? escapeHtml(name) : shown(`${name}′`) + hidden(`Upper ${solfege(degree)}`);
}

function noteChipsMarkup(course: Course): string {
  const chips = course.tones.notes
    .map((note) => {
      const isNew = isNewNote(course, note);
      const tag = isNew ? ` <span class="new-tag">New</span>` : "";
      return `<li class="note-chip${isNew ? " new" : ""}">${noteMarkup(note)}${tag}</li>`;
    })
    .join("");
  return `<ul class="note-chips" aria-label="Notes">${chips}</ul>`;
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
  const exercise = focusExercise(model.curriculumProgress, course) ?? coreExercises(course)[0];
  const name = course.exercises.length > 1 ? `: ${exerciseName(exercise)}` : "";
  const heading = `<h3 class="unlock-heading">To pass Course ${courseNumber(model.curriculum, course)}${escapeHtml(name)}</h3>`;
  return heading + unlockRowsMarkup(model.masteryProgress(exercise), model.settings.labelStyles);
}

/** What an exercise's row explains: what makes it different, then its mastery checks or how its mastery stands. */
function exerciseExplanationMarkup(model: AppModelApi, exercise: Exercise, isHarder: boolean): string {
  const notes = [
    ...(isHarder ? [`${stretchExplanation}.`] : []),
    ...(exercise.params.context === "drone" ? [glossary.drone.meaning] : []),
  ];
  return (
    `<p><strong>${escapeHtml(exerciseName(exercise))}</strong></p>` +
    notes.map((note) => `<p>${escapeHtml(note)}</p>`).join("") +
    masteryExplanationMarkup(model, exercise)
  );
}

function masteryExplanationMarkup(model: AppModelApi, exercise: Exercise): string {
  const status = exerciseProgressStatus(model, exercise);
  if (status === "mastered") return `<p>${masteredExplanation}</p>`;
  if (status === "needsReview") return `<p>${needsReviewExplanation}</p>`;
  const progress = model.masteryProgress(exercise);
  const weakestName = degreeName(model.settings.labelStyles, progress.weakestDegree.degree);
  const checks = masteryChecks(progress, weakestName).map(({ text, isMet }) => {
    const mark = isMet ? `${shown(" ✓")}${hidden(", met")}` : "";
    return `<li class="check${isMet ? " met" : ""}">${escapeHtml(text)}${mark}</li>`;
  });
  return `<ul class="check-list">${checks.join("")}</ul>`;
}

/** Orange badges for what stands out about an exercise; new and learning ones at the learner's level have none. */
function exerciseBadgeMarkup(status: ExerciseProgressStatus, isHarder: boolean): string {
  if (isHarder) return `<span class="stretch-tag">Harder</span>`;
  return status === "needsReview" ? `<span class="stretch-tag">Needs review</span>` : "";
}

/** A harder exercise is unmastered and above the easiest unmastered one, as a session's Stretch tag means. */
function exerciseRowMarkup(model: AppModelApi, course: Course, exercise: Exercise): string {
  const unmastered = course.exercises.filter((each) => !isExerciseMastered(model.curriculumProgress, each));
  const isHarder = unmastered.includes(exercise) && unmastered.some(({ difficulty }) => difficulty < exercise.difficulty);
  const status = exerciseProgressStatus(model, exercise);
  const fraction = masteryFraction(model.masteryProgress(exercise));
  const name = exerciseName(exercise);
  const trigger =
    masteryRingMarkup(fraction, status) +
    `<span class="exercise-name">${escapeHtml(name)}</span>` +
    exerciseBadgeMarkup(status, isHarder);
  const row = explainThisMarkup({
    trigger,
    triggerClass: "exercise-trigger",
    name: exerciseRowName(name, status, Math.round(fraction * 100), isHarder),
    content: exerciseExplanationMarkup(model, exercise, isHarder),
  });
  return `<li class="exercise-row ${status}">${row}</li>`;
}

/** A bar towards passing the course, with what passing takes behind an ⓘ; or that it is passed. */
function toPassMarkup(model: AppModelApi, course: Course): string {
  const progress = model.curriculumProgress;
  if (isCoursePassed(progress, course)) return `<div class="to-pass passed">${shown("✓ ")}Passed</div>`;
  const fraction = coursePassFraction(progress, course, (exercise) => masteryFraction(model.masteryProgress(exercise)));
  const percent = Math.round(fraction * 100);
  const core = coreExercises(course);
  const corePoints = core.reduce((sum, { difficulty }) => sum + difficulty, 0);
  const explanation = toPassExplanation(core.map(exerciseName), corePoints < course.pass.points);
  return (
    `<div class="to-pass"><span>To pass</span>` +
    infoButtonMarkup(toPassButtonName, `<p>${escapeHtml(explanation)}</p>`) +
    `<div class="pass-bar" role="progressbar" aria-label="${passProgressName}" aria-valuemin="0" aria-valuemax="100" ` +
    `aria-valuenow="${percent}" aria-valuetext="${passProgressText(percent)}"><span style="width:${percent}%"></span></div></div>`
  );
}

function courseExercisesMarkup(model: AppModelApi, course: Course): string {
  const rows = course.exercises.map((exercise) => exerciseRowMarkup(model, course, exercise)).join("");
  return (
    `<div class="group course-exercises">${toPassMarkup(model, course)}` +
    `<ul class="exercise-list" aria-label="Exercises">${rows}</ul></div>`
  );
}

function glossaryMarkup(entries: readonly GlossaryEntry[]): string {
  return entries.map(({ term, meaning }) => `<p><strong>${capitalized(term)}</strong><br>${meaning}</p>`).join("");
}

/** The course's objective, followed by an ⓘ when it uses words a newcomer may not know. */
function objectiveMarkup({ objective }: Course): string {
  if (!objective) return "";
  const terms = termsIn(objective);
  const info = terms.length > 0 ? ` ${infoButtonMarkup(glossaryButtonName(terms), glossaryMarkup(terms))}` : "";
  return `<div class="course-objective"><span>${escapeHtml(objective)}</span>${info}</div>`;
}

/**
 * The selected course on the start card: its place in the curriculum, its objective and notes, each exercise with how
 * far it is mastered, and how far the course is towards passing.
 */
export function levelCardMarkup(model: AppModelApi): string {
  const course = model.selectedCourse;
  const curriculum = model.curriculum;
  return (
    `<div class="level-card course-card">` +
    `<h3 class="level-position">${escapeHtml(courseTitle(curriculum, course))}</h3>` +
    objectiveMarkup(course) +
    noteChipsMarkup(course) +
    courseExercisesMarkup(model, course) +
    `<p class="level-path">${escapeHtml(curriculum.title)} · ` +
    `<button class="link-button inline-link" data-action="show-levels">All courses ›</button></p>` +
    `</div>`
  );
}

function courseRowMarkup(model: AppModelApi, course: Course): string {
  const status = courseStatus(model, course);
  const isSelected = course === model.selectedCourse;
  const passed = status === "passed" ? hidden("Passed") : "";
  const mark = status === "suggested" ? "Suggested" : isSelected ? "Selected" : "";
  const notes = course.tones.notes.map(noteMarkup).join(" ");
  return (
    `<li><button class="row level-row ${status}${isSelected ? " selected" : ""}" data-action="select-level" ` +
    `data-level="${escapeHtml(course.id)}"${isSelected ? ` aria-current="true"` : ""}>` +
    `<span class="level-symbol">${shown(statusSymbols[status])}${passed}</span>` +
    `<span class="level-text"><span class="level-row-title">${escapeHtml(courseTitle(model.curriculum, course))}</span>` +
    `<span class="level-row-notes">${notes}</span></span>` +
    (mark ? `<span class="level-status">${mark}</span>` : "") +
    `</button></li>`
  );
}

/** A segmented control of the curricula, if there are several; switching keeps each one's progress. */
function curriculumPickerMarkup(model: AppModelApi): string {
  if (model.curricula.length < 2) return "";
  const options = model.curricula
    .map(
      (curriculum) =>
        `<button class="curriculum-option" role="radio" aria-checked="${curriculum === model.curriculum}" ` +
        `data-action="select-curriculum" data-curriculum="${escapeHtml(curriculum.id)}">${escapeHtml(curriculum.title)}</button>`,
    )
    .join("");
  return `<div class="mode-switch curriculum-switch" role="radiogroup" aria-label="Curriculum">${options}</div>`;
}

/** The curriculum picker and description, then every course of the curriculum under its unit's heading, with its status. */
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
    `<p class="curriculum-description">${escapeHtml(curriculum.description)}</p>` +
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
