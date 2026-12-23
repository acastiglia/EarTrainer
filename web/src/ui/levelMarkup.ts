import {
  coreExercises,
  lessonPassFraction,
  exerciseIdentityOf,
  focusExercise,
  isLessonPassed,
  isExerciseMastered,
  masteryFraction,
  masteryRule,
  missingCount,
  needsReview,
  solfege,
} from "../core";
import type { Lesson, Course, DegreeLabelStyle, Exercise, MasteryProgress, PresetNote } from "../core";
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

type LessonStatus = "passed" | "suggested" | "notPassed";

const statusSymbols: Record<LessonStatus, string> = { passed: "✓", suggested: "→", notPassed: "○" };

/** Where the learner stands on one exercise of a lesson, as the lesson card shows it. */
export type ExerciseProgressStatus = "new" | "learning" | "mastered" | "needsReview";

const hidden = (text: string): string => `<span class="visually-hidden">${escapeHtml(text)}</span>`;

const shown = (text: string): string => `<span aria-hidden="true">${escapeHtml(text)}</span>`;

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function lessonNumber(course: Course, lesson: Lesson): number {
  return course.lessons.indexOf(lesson) + 1;
}

/** "Lesson 2 · Mi". */
export function lessonTitle(course: Course, lesson: Lesson): string {
  return `Lesson ${lessonNumber(course, lesson)} · ${lesson.title}`;
}

/**
 * A short name for the exercise in a lesson's list, by what it asks: "1 note", "1 note · drone", "3 notes", "Fill in 1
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
  const progress = model.courseProgress;
  if (isExerciseMastered(progress, exercise)) return needsReview(progress, exercise, model.sessionHistory) ? "needsReview" : "mastered";
  return model.masteryProgress(exercise).attempts > 0 ? "learning" : "new";
}

function lessonStatus(model: AppModelApi, lesson: Lesson): LessonStatus {
  if (isLessonPassed(model.courseProgress, lesson)) return "passed";
  return lesson === model.suggestedLesson ? "suggested" : "notPassed";
}

const isNewNote = (lesson: Lesson, { degree, octave }: PresetNote): boolean =>
  lesson.newTones.some((note) => note.degree === degree && note.octave === octave);

/** "Do", or "Do′" read as "Upper do". */
function noteMarkup({ degree, octave }: PresetNote): string {
  const name = capitalized(solfege(degree));
  return octave === 0 ? escapeHtml(name) : shown(`${name}′`) + hidden(`Upper ${solfege(degree)}`);
}

function noteChipsMarkup(lesson: Lesson): string {
  const chips = lesson.tones.notes
    .map((note) => {
      const isNew = isNewNote(lesson, note);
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
 * What mastering the lesson's focus exercise takes and where the learner stands, or that the lesson is passed, as
 * the end of a session shows it.
 */
export function unlockMarkup(model: AppModelApi, lesson: Lesson): string {
  if (isLessonPassed(model.courseProgress, lesson)) {
    return `<p class="level-passed">${shown("✓ ")}Passed</p>`;
  }
  const exercise = focusExercise(model.courseProgress, lesson) ?? coreExercises(lesson)[0];
  const name = lesson.exercises.length > 1 ? `: ${exerciseName(exercise)}` : "";
  const heading = `<h3 class="unlock-heading">To pass Lesson ${lessonNumber(model.course, lesson)}${escapeHtml(name)}</h3>`;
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
function exerciseRowMarkup(model: AppModelApi, lesson: Lesson, exercise: Exercise): string {
  const unmastered = lesson.exercises.filter((each) => !isExerciseMastered(model.courseProgress, each));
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

/** A bar towards passing the lesson, with what passing takes behind an ⓘ; or that it is passed. */
function toPassMarkup(model: AppModelApi, lesson: Lesson): string {
  const progress = model.courseProgress;
  if (isLessonPassed(progress, lesson)) return `<div class="to-pass passed">${shown("✓ ")}Passed</div>`;
  const fraction = lessonPassFraction(progress, lesson, (exercise) => masteryFraction(model.masteryProgress(exercise)));
  const percent = Math.round(fraction * 100);
  const core = coreExercises(lesson);
  const corePoints = core.reduce((sum, { difficulty }) => sum + difficulty, 0);
  const explanation = toPassExplanation(core.map(exerciseName), corePoints < lesson.pass.points);
  return (
    `<div class="to-pass"><span>To pass</span>` +
    infoButtonMarkup(toPassButtonName, `<p>${escapeHtml(explanation)}</p>`) +
    `<div class="pass-bar" role="progressbar" aria-label="${passProgressName}" aria-valuemin="0" aria-valuemax="100" ` +
    `aria-valuenow="${percent}" aria-valuetext="${passProgressText(percent)}"><span style="width:${percent}%"></span></div></div>`
  );
}

function lessonExercisesMarkup(model: AppModelApi, lesson: Lesson): string {
  const rows = lesson.exercises.map((exercise) => exerciseRowMarkup(model, lesson, exercise)).join("");
  return (
    `<div class="group lesson-exercises">${toPassMarkup(model, lesson)}` +
    `<ul class="exercise-list" aria-label="Exercises">${rows}</ul></div>`
  );
}

function glossaryMarkup(entries: readonly GlossaryEntry[]): string {
  return entries.map(({ term, meaning }) => `<p><strong>${capitalized(term)}</strong><br>${meaning}</p>`).join("");
}

/** The lesson's objective, followed by an ⓘ when it uses words a newcomer may not know. */
function objectiveMarkup({ objective }: Lesson): string {
  if (!objective) return "";
  const terms = termsIn(objective);
  const info = terms.length > 0 ? ` ${infoButtonMarkup(glossaryButtonName(terms), glossaryMarkup(terms))}` : "";
  return `<div class="lesson-objective"><span>${escapeHtml(objective)}</span>${info}</div>`;
}

/**
 * The selected lesson on the start card: its place in the course, its objective and notes, each exercise with how
 * far it is mastered, and how far the lesson is towards passing.
 */
export function levelCardMarkup(model: AppModelApi): string {
  const lesson = model.selectedLesson;
  const course = model.course;
  return (
    `<div class="level-card lesson-card">` +
    `<h3 class="level-position">${escapeHtml(lessonTitle(course, lesson))}</h3>` +
    objectiveMarkup(lesson) +
    noteChipsMarkup(lesson) +
    lessonExercisesMarkup(model, lesson) +
    `<p class="level-path">${escapeHtml(course.title)} · ` +
    `<button class="link-button inline-link" data-action="show-levels">All lessons ›</button></p>` +
    `</div>`
  );
}

function lessonRowMarkup(model: AppModelApi, lesson: Lesson): string {
  const status = lessonStatus(model, lesson);
  const isSelected = lesson === model.selectedLesson;
  const passed = status === "passed" ? hidden("Passed") : "";
  const mark = status === "suggested" ? "Suggested" : isSelected ? "Selected" : "";
  const notes = lesson.tones.notes.map(noteMarkup).join(" ");
  return (
    `<li><button class="row level-row ${status}${isSelected ? " selected" : ""}" data-action="select-level" ` +
    `data-level="${escapeHtml(lesson.id)}"${isSelected ? ` aria-current="true"` : ""}>` +
    `<span class="level-symbol">${shown(statusSymbols[status])}${passed}</span>` +
    `<span class="level-text"><span class="level-row-title">${escapeHtml(lessonTitle(model.course, lesson))}</span>` +
    `<span class="level-row-notes">${notes}</span></span>` +
    (mark ? `<span class="level-status">${mark}</span>` : "") +
    `</button></li>`
  );
}

/** A segmented control of the courses, if there are several; switching keeps each one's progress. */
function coursePickerMarkup(model: AppModelApi): string {
  if (model.courses.length < 2) return "";
  const options = model.courses
    .map(
      (course) =>
        `<button class="course-option" role="radio" aria-checked="${course === model.course}" ` +
        `data-action="select-course" data-course="${escapeHtml(course.id)}">${escapeHtml(course.title)}</button>`,
    )
    .join("");
  return `<div class="mode-switch course-switch" role="radiogroup" aria-label="Course">${options}</div>`;
}

/** The course picker and description, then every lesson of the course under its unit's heading, with its status. */
export function levelListMarkup(model: AppModelApi): string {
  const course = model.course;
  const listed = new Set(course.units.flatMap(({ lessonIDs }) => lessonIDs));
  const groups = [
    ...course.units.map(({ title, lessonIDs }) => ({ title, lessons: course.lessons.filter(({ id }) => lessonIDs.includes(id)) })),
    { title: "", lessons: course.lessons.filter(({ id }) => !listed.has(id)) },
  ].filter(({ lessons }) => lessons.length > 0);
  const units = groups
    .map(
      ({ title, lessons }) =>
        (title ? `<h3 class="unit-title">${escapeHtml(title)}</h3>` : "") +
        `<ol class="group" aria-label="${escapeHtml(title || "Lessons")}">` +
        lessons.map((lesson) => lessonRowMarkup(model, lesson)).join("") +
        `</ol>`,
    )
    .join("");
  return (
    `<section class="level-list"><div class="level-list-header">` +
    `<button class="back-button" data-action="hide-levels">‹ Practice</button>` +
    `<h2>${escapeHtml(course.title)}</h2></div>` +
    coursePickerMarkup(model) +
    `<p class="course-description">${escapeHtml(course.description)}</p>` +
    units +
    `</section>`
  );
}

const passedMarkup = (course: Course, lesson: Lesson): string =>
  `<p class="level-result">${shown("✓ ")}${escapeHtml(lessonTitle(course, lesson))} passed</p>`;

/**
 * The lessons a session passed: the highest one by name, and the earlier ones as a short list, for example
 * "Also marked passed: Lessons 1–5".
 */
function passedSummaryMarkup(course: Course, passedLessons: readonly Lesson[]): string {
  const highest = passedLessons.at(-1);
  if (!highest) return "";
  const earlier = passedLessons.slice(0, -1).map((lesson) => lessonNumber(course, lesson));
  if (earlier.length === 0) return passedMarkup(course, highest);
  const label = earlier.length === 1 ? `Lesson ${earlier[0]}` : `Lessons ${numberRanges(earlier)}`;
  return passedMarkup(course, highest) + `<p class="earlier-passed">Also marked passed: ${label}</p>`;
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
 * The exercises a session newly mastered, by name, with the number of the first lesson that has it when that isn't
 * the session's lesson: "Mastered: 1 note, 2 notes".
 */
function masteredSummaryMarkup(course: Course, lesson: Lesson | undefined, mastered: readonly Exercise[]): string {
  if (mastered.length === 0) return "";
  const hasIdentity = (exercises: readonly Exercise[], identity: string) => exercises.some((other) => exerciseIdentityOf(other) === identity);
  const names = mastered.map((exercise) => {
    const identity = exerciseIdentityOf(exercise);
    const home = course.lessons.find(({ exercises }) => hasIdentity(exercises, identity));
    const isInLesson = lesson !== undefined && hasIdentity(lesson.exercises, identity);
    const where = isInLesson || !home ? "" : ` (Lesson ${lessonNumber(course, home)})`;
    return `<li>${escapeHtml(exerciseName(exercise) + where)}</li>`;
  });
  return `<div class="mastered-exercises"><span>Mastered:</span><ul aria-label="Newly mastered">${names.join("")}</ul></div>`;
}

/**
 * At the end of a session: the lessons it passed, the exercises it mastered and, on the path, the next suggested
 * lesson, or what passing the lesson practised still takes.
 */
export function levelSummaryMarkup(
  model: AppModelApi,
  lesson: Lesson | undefined,
  passedLessons: readonly Lesson[],
  masteredExercises: readonly Exercise[] = [],
): string {
  const course = model.course;
  const passed = passedSummaryMarkup(course, passedLessons) + masteredSummaryMarkup(course, lesson, masteredExercises);
  if (!lesson) return passed;
  if (passedLessons.includes(lesson)) {
    const next = model.suggestedLesson;
    const nextText = next ? `Next: ${lessonTitle(course, next)}` : "Every lesson passed";
    return passed + `<p class="next-level">${escapeHtml(nextText)}</p>`;
  }
  return passed + `<div class="level-card">${unlockMarkup(model, lesson)}</div>`;
}
