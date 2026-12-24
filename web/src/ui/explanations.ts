import { masteryRule } from "../core";
import type { IntroductionID, MasteryProgress, SessionScore } from "../core";
import type { ExerciseProgressStatus } from "./levelMarkup";

/**
 * The app's inline help, in one place so its wording and vocabulary stay consistent. Explanations are
 * shown where something first matters (a one-line introduction with Got it, an accessible name, a tooltip)
 * rather than as permanent captions. See docs/proposals/ui-simplification.md.
 */

/** The first time the learner meets an exercise type, what it asks, until they dismiss it. */
export const exerciseTypeIntroductions: Record<IntroductionID, string> = {
  dictation: "You'll hear the key, then a note or a short melody. Play what you heard.",
  fillIn: "Listen, then play the whole melody. Some of its notes are named for you.",
};

/** What a Stretch tag on a question means. */
export const stretchExplanation = "Harder than your current exercise";

/** The replay buttons' short visible titles and their accessible names; the question's notes are one note or a melody. */
export const replayButtons = {
  note: { title: "Replay", name: "Replay the note" },
  melody: { title: "Replay", name: "Replay the melody" },
  key: { title: "Key", name: "Replay the key" },
  chord: { title: "Chord", name: "Replay the chord" },
} as const;

/** The accessible name of the session's progress bar. */
export const sessionProgressName = "Session progress";

/** The progress bar's spoken value: where the learner is and how much they've got right. */
export function sessionProgressText(
  questionNumber: number,
  questionCount: number | null,
  { correct, credit, answered }: SessionScore,
): string {
  const question = questionCount === null ? `Question ${questionNumber}` : `Question ${questionNumber} of ${questionCount}`;
  const result = credit === correct ? `${correct} correct` : `${Math.round((credit / answered) * 100)}% right`;
  return `${question}, ${result}`;
}

/** A run of right answers is shown from this length on; shorter ones aren't worth the space. */
export const minimumShownStreak = 3;

/** The streak badge's text. */
export function streakText(streak: number): string {
  return `${streak} in a row`;
}

/** A musical word the app uses, what it means, and the question its explanation answers. */
export interface GlossaryEntry {
  readonly term: string;
  readonly question: string;
  readonly meaning: string;
}

export const glossary = {
  cadence: {
    term: "cadence",
    question: "What is a cadence?",
    meaning: "A few chords played before the note that set the key, so do sounds like home.",
  },
  drone: {
    term: "drone",
    question: "What is a drone?",
    meaning: "Do and sol held under the question, to keep the key in your ear. No chords are played first.",
  },
  tonicTriad: {
    term: "tonic triad",
    question: "What is the tonic triad?",
    meaning: "The three notes of the home chord: do, mi, sol.",
  },
  pentatonic: {
    term: "pentatonic",
    question: "What is the pentatonic?",
    meaning: "The five-note major scale: do, re, mi, sol, la.",
  },
} satisfies Record<string, GlossaryEntry>;

/** The glossary's entries whose terms the text uses. */
export function termsIn(text: string): GlossaryEntry[] {
  const lowercased = text.toLowerCase();
  return Object.values(glossary).filter(({ term }) => lowercased.includes(term));
}

/** The accessible name of the button that explains these terms. */
export function glossaryButtonName(entries: readonly GlossaryEntry[]): string {
  return entries.length === 1 ? entries[0].question : "What these words mean";
}

/** Rounded down, so a shown percentage never meets a rule the whole-percent comparison doesn't. */
export const unlockPercent = (accuracy: number): string => `${Math.floor(accuracy * 100)}%`;

export interface MasteryCheck {
  readonly text: string;
  readonly isMet: boolean;
}

/** Each part of the mastery rule as a sentence, with where the learner stands on it. */
export function masteryChecks(progress: MasteryProgress, weakestName: string): MasteryCheck[] {
  const { attempts, overallPercent, degreePercent, days } = masteryRule;
  const { overallAccuracy, weakestDegree: weakest } = progress;
  const overall = overallAccuracy === undefined ? "none yet" : `${unlockPercent(overallAccuracy)} so far`;
  const hasNoNotes = progress.degrees.every(({ answers }) => answers === 0);
  const noWeakestScore = hasNoNotes ? "no answers yet" : `none for ${weakestName} yet`;
  const lowest = weakest.accuracy === undefined ? noWeakestScore : `${weakestName} is lowest, at ${unlockPercent(weakest.accuracy)}`;
  return [
    { text: `Answer ${attempts} questions: ${progress.attempts} so far`, isMet: progress.hasEnoughAttempts },
    { text: `Get ${overallPercent}% of notes right: ${overall}`, isMet: progress.isOverallMet },
    { text: `Get each note of the scale ${degreePercent}% right: ${lowest}`, isMet: progress.isEveryDegreeMet },
    { text: `Practise on ${days} days: ${progress.days} so far`, isMet: progress.hasEnoughDays },
  ];
}

export const masteredExplanation = "Mastered.";

export const needsReviewExplanation =
  `Mastered, but fewer than ${masteryRule.reviewPercent}% of the notes in your last ${masteryRule.reviewAttempts} questions were right. ` +
  "Practise it again.";

/** The accessible name of an exercise's row on the lesson card, saying what its ring and badge show. */
export function exerciseRowName(name: string, status: ExerciseProgressStatus, percent: number, isHarder: boolean): string {
  const standing: Record<ExerciseProgressStatus, string> = {
    new: "not started",
    learning: `${percent}% mastered`,
    mastered: "mastered",
    needsReview: "needs review",
  };
  return [name, ...(isHarder ? ["harder"] : []), standing[status]].join(", ");
}

export const toPassButtonName = "How to pass this lesson";

/** What passing takes: its core exercises and, when their difficulties don't add up to the lesson's points, others. */
export function toPassExplanation(coreNames: readonly string[], needsOthers: boolean): string {
  const core = `To pass this lesson, master ${coreNames.map((name) => `“${name}”`).join(" and ")}.`;
  return needsOthers ? `${core} Then master others until the bar is full; harder ones fill it more.` : core;
}

/** The accessible name of the bar towards passing a lesson. */
export const passProgressName = "Progress to passing";

export function passProgressText(percent: number): string {
  return `${percent}% of the way`;
}
