import { degreeNumber, solfege } from "../core";
import type { DegreeLabelStyle, MovedDegree, ScaleDegree, SessionComparison, SessionHistory, SessionRecord } from "../core";
import { escapeHtml } from "./html";

const percent = (accuracy: number): string => `${Math.round(accuracy * 100)}%`;

/** For example "Do, Re, Mi, Fa sessions with a cadence". */
function exerciseText({ settings }: SessionRecord, count: number): string {
  const sessions = count === 1 ? "session" : "sessions";
  const context = { cadence: "a cadence", drone: "a drone", random: "a cadence or a drone" }[settings.context];
  return `${settings.noteSet.title} ${sessions} with ${context}`;
}

/** For example "85%, up from 72% over your last 5 Do, Re, Mi, Fa sessions with a cadence". */
export function comparisonText(comparison: SessionComparison, record: SessionRecord): string {
  const { accuracy, previousAccuracy, previousSessionCount: count } = comparison;
  if (previousAccuracy === undefined) return `Your first ${exerciseText(record, 1)}`;
  const recent = count === 1 ? `your last ${exerciseText(record, 1)}` : `your last ${count} ${exerciseText(record, count)}`;
  const [current, previous] = [Math.round(accuracy * 100), Math.round(previousAccuracy * 100)];
  if (current === previous) return `${percent(accuracy)}, level with ${recent}`;
  const direction = current > previous ? "up" : "down";
  return `${percent(accuracy)}, ${direction} from ${percent(previousAccuracy)} ${count === 1 ? "in" : "over"} ${recent}`;
}

/** By number with the number labels, otherwise by solfège, as note names depend on the key. */
export function degreeName(styles: readonly DegreeLabelStyle[], degree: ScaleDegree): string {
  return styles[0] === "number" ? degreeNumber(degree) : solfege(degree);
}

function degreeText(styles: readonly DegreeLabelStyle[], { degree, previousAccuracy, recentAccuracy }: MovedDegree): string {
  return `${degreeName(styles, degree)}: ${percent(previousAccuracy)} → ${percent(recentAccuracy)}`;
}

/** The comparison with recent sessions, a personal best and the degrees that moved, under the session's score. */
export function sessionHistoryMarkup(history: SessionHistory, record: SessionRecord, styles: readonly DegreeLabelStyle[]): string {
  const comparison = history.comparison(record);
  const moved = history.movedDegrees(record.exercise);
  const items = moved.map((degree) => `<li>${escapeHtml(degreeText(styles, degree))}</li>`).join("");
  return (
    (comparison ? `<p class="comparison">${escapeHtml(comparisonText(comparison, record))}</p>` : "") +
    (comparison?.isPersonalBest ? `<p class="personal-best">New personal best</p>` : "") +
    (moved.length > 0 ? `<ul class="moved-degrees" aria-label="Notes that changed">${items}</ul>` : "")
  );
}
