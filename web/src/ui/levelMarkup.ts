import { isLevelPassed, solfege, unlockWindowLimits } from "../core";
import type { DegreeLabelStyle, Level, LevelPath, PresetNote, UnlockProgress } from "../core";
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

export function levelNumber(path: LevelPath, level: Level): number {
  return path.levels.indexOf(level) + 1;
}

/** The title without its "Level N · " prefix, for example "Fa". */
export function levelName(level: Level): string {
  return level.title.replace(/^Level \d+ · /, "");
}

function levelStatus(model: AppModelApi, level: Level): LevelStatus {
  if (isLevelPassed(model.pathProgress, level)) return "passed";
  return level === model.suggestedLevel ? "suggested" : "notPassed";
}

const isNewNote = (level: Level, { degree, octave }: PresetNote): boolean =>
  level.newNotes.some((note) => note.degree === degree && note.octave === octave);

/** "Do", or "Do′" read as "Upper do"; a new note gets a dot, read as "new". */
function noteMarkup(level: Level, note: PresetNote): string {
  const name = capitalized(solfege(note.degree));
  const label = note.octave === 0 ? escapeHtml(name) : shown(`${name}′`) + hidden(`Upper ${solfege(note.degree)}`);
  return isNewNote(level, note) ? `${label}${shown("•")}${hidden(", new")}` : label;
}

function noteChipsMarkup(level: Level): string {
  const chips = level.noteSet.notes
    .map((note) => `<li class="note-chip${isNewNote(level, note) ? " new" : ""}">${noteMarkup(level, note)}</li>`)
    .join("");
  const legend = level.newNotes.length > 0 ? `<p class="chip-legend" aria-hidden="true">• new at this level</p>` : "";
  return `<ul class="note-chips" aria-label="Notes">${chips}</ul>${legend}`;
}

function unlockRow(title: string, value: string, isMet: boolean): string {
  const mark = isMet ? ` ${shown("✓")}${hidden(", met")}` : "";
  return `<div class="row"><dt>${escapeHtml(title)}</dt><dd>${value}${mark}</dd></div>`;
}

const needed = (text: string): string => ` <span class="needed">(${escapeHtml(text)})</span>`;

function sessionScoresMarkup(progress: UnlockProgress, sessions: number): string {
  const scores = progress.sessions.map(({ accuracy }) => `<span>${unlockPercent(accuracy)}</span>`);
  const missing = Math.max(0, sessions - scores.length);
  const notYet = Array.from({ length: missing }, () => `<span>${shown("—")}${hidden("not yet")}</span>`);
  return `<span class="session-scores">${[...scores, ...notYet].join("")}</span>`;
}

function unlockRowsMarkup(level: Level, progress: UnlockProgress, styles: readonly DegreeLabelStyle[]): string {
  const rule = level.unlock;
  const { overallAccuracy, weakestDegree: weakest } = progress;
  const notYet = shown("—") + hidden("none yet");
  const overall = overallAccuracy === undefined ? notYet : unlockPercent(overallAccuracy);
  const weakestScore = weakest.accuracy === undefined ? notYet : unlockPercent(weakest.accuracy);
  return (
    `<dl class="group unlock-rows">` +
    unlockRow(
      `Last ${rule.sessions} sessions`,
      sessionScoresMarkup(progress, rule.sessions) + needed(`${rule.sessionPercent}% each`),
      progress.hasEnoughSessions && progress.isEverySessionMet,
    ) +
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

/** What passing the level takes and where the learner stands, or that it is passed. */
export function unlockMarkup(model: AppModelApi, level: Level): string {
  if (isLevelPassed(model.pathProgress, level)) {
    return `<p class="level-passed">${shown("✓ ")}Passed</p>`;
  }
  const heading = `<h3 class="unlock-heading">To pass Level ${levelNumber(model.levelPath, level)}</h3>`;
  return heading + unlockRowsMarkup(level, model.unlockProgress(level), model.settings.labelStyles);
}

/** The selected level on the start card: where it is on the path, its notes and what passing it takes. */
export function levelCardMarkup(model: AppModelApi): string {
  const level = model.selectedLevel;
  const path = model.levelPath;
  return (
    `<div class="level-card">` +
    `<p class="level-position">${escapeHtml(path.title)} · Level ${levelNumber(path, level)} of ${path.levels.length}</p>` +
    `<h3 class="level-name">${escapeHtml(levelName(level))}</h3>` +
    noteChipsMarkup(level) +
    unlockMarkup(model, level) +
    `</div>`
  );
}

function levelRowMarkup(model: AppModelApi, level: Level): string {
  const status = levelStatus(model, level);
  const { symbol, words } = statusText[status];
  const isSelected = level === model.selectedLevel;
  const notes = level.noteSet.notes.map((note) => noteMarkup(level, note)).join(" ");
  return (
    `<li><button class="row level-row ${status}${isSelected ? " selected" : ""}" data-action="select-level" ` +
    `data-level="${escapeHtml(level.id)}"${isSelected ? ` aria-current="true"` : ""}>` +
    `<span class="level-symbol" aria-hidden="true">${symbol}</span>` +
    `<span class="level-text"><span class="level-row-title">${escapeHtml(level.title)}</span>` +
    `<span class="level-row-notes">${notes}</span></span>` +
    `<span class="level-status"><span>${words}</span>${isSelected ? `<span class="level-selected">Selected</span>` : ""}</span>` +
    `</button></li>`
  );
}

/** Every level of the path, in order, with its status; any of them can be chosen. */
export function levelListMarkup(model: AppModelApi): string {
  const path = model.levelPath;
  const rows = path.levels.map((level) => levelRowMarkup(model, level)).join("");
  return (
    `<section class="level-list"><div class="level-list-header">` +
    `<button class="back-button" data-action="hide-levels">‹ Practice</button>` +
    `<h2>${escapeHtml(path.title)}</h2></div>` +
    `<p class="level-list-hint">Doing the levels in order is recommended, but you can practise any of them.</p>` +
    `<ol class="group" aria-label="Levels">${rows}</ol></section>`
  );
}

const passedMarkup = (level: Level): string => `<p class="level-result">${shown("✓ ")}${escapeHtml(level.title)} passed</p>`;

/**
 * At the end of a session: the levels it passed and, on the path, the next suggested level, or what
 * passing the level practised still takes.
 */
export function levelSummaryMarkup(model: AppModelApi, level: Level | undefined, passedLevels: readonly Level[], answered: number): string {
  const passed = passedLevels.map(passedMarkup).join("");
  if (!level) return passed;
  if (passedLevels.includes(level)) {
    const next = model.suggestedLevel;
    return passed + (next ? `<p class="next-level">Next: ${escapeHtml(next.title)}</p>` : `<p class="next-level">Every level passed</p>`);
  }
  const isTooShort = answered > 0 && answered < unlockWindowLimits.minimumSessionAnswers && !isLevelPassed(model.pathProgress, level);
  const shortNote = isTooShort
    ? `<p class="short-session">Sessions of fewer than ${unlockWindowLimits.minimumSessionAnswers} answers don't count toward passing.</p>`
    : "";
  return passed + `<div class="level-card">${unlockMarkup(model, level)}</div>` + shortNote;
}
