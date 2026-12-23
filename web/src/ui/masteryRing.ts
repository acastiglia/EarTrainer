import type { ExerciseProgressStatus } from "./levelMarkup";

const radius = 12;
const circumference = 2 * Math.PI * radius;

const circle = (className: string, attributes = ""): string =>
  `<circle class="${className}" cx="14" cy="14" r="${radius}" fill="none" stroke-width="3"${attributes}/>`;

/** The arc clockwise from 12 o'clock; none at 0, where a round cap would still draw a dot. */
function arcMarkup(fraction: number): string {
  if (fraction <= 0) return "";
  const dashes = `${(fraction * circumference).toFixed(2)} ${circumference.toFixed(2)}`;
  return circle("ring-arc", ` stroke-dasharray="${dashes}" transform="rotate(-90 14 14)"`);
}

const symbols: Partial<Record<ExerciseProgressStatus, string>> = { mastered: "✓", needsReview: "!" };

/** A ring filling towards mastery; full once mastered, with a ✓, or a ! when the exercise needs review. */
export function masteryRingMarkup(fraction: number, state: ExerciseProgressStatus): string {
  const symbol = symbols[state];
  const inside = symbol ? `<text x="14" y="14" text-anchor="middle" dominant-baseline="central">${symbol}</text>` : "";
  return (
    `<svg class="mastery-ring ${state}" viewBox="0 0 28 28" aria-hidden="true" focusable="false">` +
    circle("ring-track") +
    arcMarkup(symbol ? 1 : fraction) +
    inside +
    `</svg>`
  );
}
