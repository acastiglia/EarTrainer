export type RepeatedNotes = "never" | "rarely" | "sometimes" | "anyTime";

export const repeatedNotesOptions: readonly RepeatedNotes[] = ["never", "rarely", "sometimes", "anyTime"];

export const defaultRepeatedNotes: RepeatedNotes = "sometimes";

const titles: Record<RepeatedNotes, string> = {
  never: "Never",
  rarely: "Rarely",
  sometimes: "Sometimes",
  anyTime: "Any time",
};

const weights: Record<RepeatedNotes, { repeat: number; other: number }> = {
  never: { repeat: 0, other: 1 },
  rarely: { repeat: 1, other: 4 },
  sometimes: { repeat: 1, other: 2 },
  anyTime: { repeat: 1, other: 1 },
};

export function isRepeatedNotes(value: unknown): value is RepeatedNotes {
  return repeatedNotesOptions.includes(value as RepeatedNotes);
}

export function repeatedNotesTitle(repeatedNotes: RepeatedNotes): string {
  return titles[repeatedNotes];
}

/** The weight of the degree just asked and of each other degree, as integers so both cores stay exact. */
export function repeatedNotesWeights(repeatedNotes: RepeatedNotes): { repeat: number; other: number } {
  return weights[repeatedNotes];
}
