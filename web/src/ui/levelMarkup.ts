import { coreExercises, isCoursePassed, masteryRule, solfege } from "../core";
import type { Course, Curriculum, DegreeLabelStyle, MasteryProgress, PresetNote } from "../core";
import type { AppModelApi } from "../app/contracts";
import { escapeHtml } from "./html";
import { degreeName } from "./sessionSummary";

type LevelStatus = "passed" | "suggested" | "notPassed";

const statusText: Record<LevelStatus, { symbol: string; words: string }> = {
  passed: { symbol: "✓", words: "Passed" },
  suggested: { symbol: "→", words: "Suggested" },
  notPassed: { symbol: "○", words: "Not yet passed" },
};

const hidden = (text: string): string => `<span class="visually-hidden">${escapeHtml(text)}</span>`;

const shown = (text: string): string => `<span aria-hidden="true">${escapeHtml(text)}</span>`;

/** Rounded down, so a shown percentage never meets a rule the whole-percent comparison doesn't. */
const unlockPercent = (accuracy: number): string => `${Math.floor(accuracy * 100)}%`;

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export function levelNumber(curriculum: Curriculum, course: Course): number {
  return curriculum.courses.indexOf(course) + 1;
}

function levelStatus(model: AppModelApi, course: Course): LevelStatus {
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
  const legend = course.newTones.length > 0 ? `<p class="chip-legend" aria-hidden="true">• new at this level</p>` : "";
  return `<ul class="note-chips" aria-label="Notes">${chips}</ul>${legend}`;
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

/** What mastering the course's core exercise takes and where the learner stands, or that the course is passed. */
export function unlockMarkup(model: AppModelApi, course: Course): string {
  if (isCoursePassed(model.curriculumProgress, course)) {
    return `<p class="level-passed">${shown("✓ ")}Passed</p>`;
  }
  const heading = `<h3 class="unlock-heading">To pass Level ${levelNumber(model.curriculum, course)}</h3>`;
  const exercise = coreExercises(course)[0];
  return heading + unlockRowsMarkup(model.masteryProgress(exercise), model.settings.labelStyles);
}

/** The selected course on the start card: where it is in the curriculum, its notes and what passing it takes. */
export function levelCardMarkup(model: AppModelApi): string {
  const course = model.selectedCourse;
  const curriculum = model.curriculum;
  const isOverDrone = coreExercises(course)[0].params.context === "drone";
  return (
    `<div class="level-card">` +
    `<p class="level-path">${escapeHtml(curriculum.title)}</p>` +
    `<h3 class="level-position">Level ${levelNumber(curriculum, course)} of ${curriculum.courses.length}</h3>` +
    noteChipsMarkup(course) +
    (isOverDrone ? `<p class="level-context">Over a drone instead of a cadence</p>` : "") +
    unlockMarkup(model, course) +
    `</div>`
  );
}

function levelRowMarkup(model: AppModelApi, course: Course): string {
  const status = levelStatus(model, course);
  const { symbol, words } = statusText[status];
  const isSelected = course === model.selectedCourse;
  const notes = course.tones.notes.map((note) => noteMarkup(course, note)).join(" ");
  return (
    `<li><button class="row level-row ${status}${isSelected ? " selected" : ""}" data-action="select-level" ` +
    `data-level="${escapeHtml(course.id)}"${isSelected ? ` aria-current="true"` : ""}>` +
    `<span class="level-symbol" aria-hidden="true">${symbol}</span>` +
    `<span class="level-text"><span class="level-row-title">${escapeHtml(course.title)}</span>` +
    `<span class="level-row-notes">${notes}</span></span>` +
    `<span class="level-status"><span>${words}</span>${isSelected ? `<span class="level-selected">Selected</span>` : ""}</span>` +
    `</button></li>`
  );
}

/** Every course of the curriculum, in order, with its status; any of them can be chosen. */
export function levelListMarkup(model: AppModelApi): string {
  const curriculum = model.curriculum;
  const rows = curriculum.courses.map((course) => levelRowMarkup(model, course)).join("");
  return (
    `<section class="level-list"><div class="level-list-header">` +
    `<button class="back-button" data-action="hide-levels">‹ Practice</button>` +
    `<h2>${escapeHtml(curriculum.title)}</h2></div>` +
    `<p class="level-list-hint">Doing the levels in order is recommended, but you can practise any of them.</p>` +
    `<ol class="group" aria-label="Levels">${rows}</ol></section>`
  );
}

const passedMarkup = (course: Course): string => `<p class="level-result">${shown("✓ ")}${escapeHtml(course.title)} passed</p>`;

/**
 * The courses a session passed: the highest one by name, and the earlier ones as a short list, for example
 * "Also marked passed: Levels 1–5".
 */
function passedSummaryMarkup(curriculum: Curriculum, passedCourses: readonly Course[]): string {
  const highest = passedCourses.at(-1);
  if (!highest) return "";
  const earlier = passedCourses.slice(0, -1).map((course) => levelNumber(curriculum, course));
  if (earlier.length === 0) return passedMarkup(highest);
  const label = earlier.length === 1 ? `Level ${earlier[0]}` : `Levels ${numberRanges(earlier)}`;
  return passedMarkup(highest) + `<p class="earlier-passed">Also marked passed: ${label}</p>`;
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
 * At the end of a session: the courses it passed and, on the path, the next suggested course, or what
 * passing the course practised still takes.
 */
export function levelSummaryMarkup(model: AppModelApi, course: Course | undefined, passedCourses: readonly Course[]): string {
  const passed = passedSummaryMarkup(model.curriculum, passedCourses);
  if (!course) return passed;
  if (passedCourses.includes(course)) {
    const next = model.suggestedCourse;
    return passed + (next ? `<p class="next-level">Next: ${escapeHtml(next.title)}</p>` : `<p class="next-level">Every level passed</p>`);
  }
  return passed + `<div class="level-card">${unlockMarkup(model, course)}</div>`;
}
