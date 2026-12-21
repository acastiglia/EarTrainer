import type { ExerciseTypeID } from "../core";

/**
 * The app's inline help, in one place so its wording and vocabulary stay consistent. Explanations are
 * shown where something first matters (a one-line introduction with Got it, an accessible name, a tooltip)
 * rather than as permanent captions. See docs/proposals/ui-simplification.md.
 */

/** The first time the learner meets an exercise type, what it asks, until they dismiss it. */
export const exerciseTypeIntroductions: Record<ExerciseTypeID, string> = {
  identify: "You'll hear the key, then one note. Play the note you heard.",
  dictation: "You'll hear the key, then a short melody. Play its notes in order; ⌫ clears the last one.",
};

/** What a Stretch tag on a question means. */
export const stretchExplanation = "Harder than your current exercise";

/** The replay buttons' short visible titles and their accessible names. */
export const replayButtons = {
  note: { title: "Note", name: "Replay the note" },
  melody: { title: "Melody", name: "Replay the melody" },
  key: { title: "Key", name: "Replay the key" },
  chord: { title: "Chord", name: "Replay the chord" },
} as const;

/** The accessible name of the session's progress bar. */
export const sessionProgressName = "Session progress";

/** The progress bar's spoken value: where the learner is and how many they've got right. */
export function sessionProgressText(questionNumber: number, questionCount: number | null, correct: number): string {
  const question = questionCount === null ? `Question ${questionNumber}` : `Question ${questionNumber} of ${questionCount}`;
  return `${question}, ${correct} correct`;
}

/** A run of right answers is shown from this length on; shorter ones aren't worth the space. */
export const minimumShownStreak = 3;

/** The streak badge's text. */
export function streakText(streak: number): string {
  return `${streak} in a row`;
}
