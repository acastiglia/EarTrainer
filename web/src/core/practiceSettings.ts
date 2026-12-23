import { DegreeLabelStyle, degreeLabelStyles, isDegreeLabelStyle } from "./labels";
import { NoteSet, builtInNoteSet, defaultNoteSet } from "./noteSet";
import { Key, allKeys } from "./key";
import { ContextChoice, isContextChoice } from "./keyContext";
import { Instrument, isInstrument } from "./instrument";
import { KeyboardRange, isKeyboardRange } from "./keyboard";
import { maxDictationLength, minDictationLength } from "./exercises/dictation";
import { RepeatedNotes, defaultRepeatedNotes, isRepeatedNotes } from "./repeatedNotes";

export interface PracticeSettings {
  noteSetID: string;
  labelStyles: DegreeLabelStyle[];
  noteDuration: number;
  /** Free practice's context; courses choose their own. */
  context: ContextChoice;
  keyboardRange: KeyboardRange;
  dimUnusedKeys: boolean;
  practiceKey: Key | "random";
  questionCount: number | null;
  autoAdvance: boolean;
  playKeyArpeggio: boolean;
  instrument: Instrument;
  repeatedNotes: RepeatedNotes;
  /** Free practice's notes per question, from `minDictationLength` (1) to `maxDictationLength`. */
  notesPerQuestion: number;
  /**
   * Free practice's missing notes per melody, the rest filled in for the learner to play along with; null for every
   * note. A number not below `notesPerQuestion` asks every note.
   */
  missingNotes: number | null;
  /** Whether free practice names the given notes of a melody with notes filled in from the start. */
  nameGivenNotes: boolean;
  /** Whether free practice asks weak degrees more often; the path always does. */
  weightWeakNotes: boolean;
}

export const questionCountOptions: readonly { value: number | null; title: string }[] = [
  { value: 10, title: "10" },
  { value: 20, title: "20" },
  { value: 30, title: "30" },
  { value: 50, title: "50" },
  { value: null, title: "Unlimited" },
];

export const defaultPracticeSettings: Readonly<PracticeSettings> = {
  noteSetID: defaultNoteSet.id,
  labelStyles: ["solfege"],
  noteDuration: 0.6,
  context: "cadence",
  keyboardRange: "oneOctave",
  dimUnusedKeys: true,
  practiceKey: "random",
  questionCount: 20,
  autoAdvance: false,
  playKeyArpeggio: true,
  instrument: "piano",
  repeatedNotes: defaultRepeatedNotes,
  notesPerQuestion: 1,
  missingNotes: null,
  nameGivenNotes: false,
  weightWeakNotes: false,
};

function isPracticeKey(value: unknown): value is Key | "random" {
  return value === "random" || allKeys.includes(value as Key);
}

function isNotesPerQuestion(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= minDictationLength && (value as number) <= maxDictationLength;
}

function isQuestionCount(value: unknown): value is number | null {
  return questionCountOptions.some((option) => option.value === value);
}

/** The selected note set; Do, Mi, Sol if `noteSetID` names none. */
export function noteSetOf(settings: Readonly<PracticeSettings>): NoteSet {
  return builtInNoteSet(settings.noteSetID) ?? defaultNoteSet;
}

/**
 * Settings saved before note sets name theirs under `preset`. Settings saved before `context`, `keyboardRange`, `dimUnusedKeys`, `practiceKey`, `questionCount`, `autoAdvance`, `playKeyArpeggio`, `instrument`, `repeatedNotes`, `notesPerQuestion`, `missingNotes`, `nameGivenNotes` or `weightWeakNotes` existed fall back to their defaults,
 * and a legacy single `labelStyle` becomes a one-element `labelStyles`.
 */
export function parsePracticeSettings(json: unknown): PracticeSettings {
  const { noteDuration, context, keyboardRange, dimUnusedKeys, practiceKey, questionCount, autoAdvance, playKeyArpeggio, instrument, repeatedNotes, notesPerQuestion, missingNotes, nameGivenNotes, weightWeakNotes } = (json ?? {}) as Record<string, unknown>;
  const noteSetID = parseNoteSetID(json);
  const labelStyles = parseLabelStyles(json);
  if (typeof noteDuration !== "number" || !Number.isFinite(noteDuration)) {
    throw new Error(`Invalid note duration: ${noteDuration}`);
  }
  if (context !== undefined && !isContextChoice(context)) throw new Error(`Invalid context: ${context}`);
  if (keyboardRange !== undefined && !isKeyboardRange(keyboardRange)) {
    throw new Error(`Invalid keyboard range: ${keyboardRange}`);
  }
  if (dimUnusedKeys !== undefined && typeof dimUnusedKeys !== "boolean") {
    throw new Error(`Invalid dimUnusedKeys: ${dimUnusedKeys}`);
  }
  if (practiceKey !== undefined && !isPracticeKey(practiceKey)) throw new Error(`Invalid practice key: ${practiceKey}`);
  if (questionCount !== undefined && !isQuestionCount(questionCount)) {
    throw new Error(`Invalid question count: ${questionCount}`);
  }
  if (autoAdvance !== undefined && typeof autoAdvance !== "boolean") {
    throw new Error(`Invalid autoAdvance: ${autoAdvance}`);
  }
  if (playKeyArpeggio !== undefined && typeof playKeyArpeggio !== "boolean") {
    throw new Error(`Invalid playKeyArpeggio: ${playKeyArpeggio}`);
  }
  if (instrument !== undefined && !isInstrument(instrument)) throw new Error(`Invalid instrument: ${instrument}`);
  if (notesPerQuestion !== undefined && !isNotesPerQuestion(notesPerQuestion)) {
    throw new Error(`Invalid notes per question: ${notesPerQuestion}`);
  }
  if (missingNotes !== undefined && missingNotes !== null && !isNotesPerQuestion(missingNotes)) {
    throw new Error(`Invalid missing notes: ${missingNotes}`);
  }
  if (nameGivenNotes !== undefined && typeof nameGivenNotes !== "boolean") {
    throw new Error(`Invalid nameGivenNotes: ${nameGivenNotes}`);
  }
  if (weightWeakNotes !== undefined && typeof weightWeakNotes !== "boolean") {
    throw new Error(`Invalid weightWeakNotes: ${weightWeakNotes}`);
  }
  return {
    noteSetID,
    labelStyles,
    noteDuration,
    context: context ?? defaultPracticeSettings.context,
    keyboardRange: keyboardRange ?? defaultPracticeSettings.keyboardRange,
    dimUnusedKeys: dimUnusedKeys ?? defaultPracticeSettings.dimUnusedKeys,
    practiceKey: practiceKey ?? defaultPracticeSettings.practiceKey,
    questionCount: questionCount === undefined ? defaultPracticeSettings.questionCount : questionCount,
    autoAdvance: autoAdvance ?? defaultPracticeSettings.autoAdvance,
    playKeyArpeggio: playKeyArpeggio ?? defaultPracticeSettings.playKeyArpeggio,
    instrument: instrument ?? defaultPracticeSettings.instrument,
    repeatedNotes: isRepeatedNotes(repeatedNotes) ? repeatedNotes : defaultPracticeSettings.repeatedNotes,
    notesPerQuestion: notesPerQuestion ?? defaultPracticeSettings.notesPerQuestion,
    missingNotes: missingNotes ?? defaultPracticeSettings.missingNotes,
    nameGivenNotes: nameGivenNotes ?? defaultPracticeSettings.nameGivenNotes,
    weightWeakNotes: weightWeakNotes ?? defaultPracticeSettings.weightWeakNotes,
  };
}

function parseNoteSetID(json: unknown): string {
  const { noteSetID, preset } = (json ?? {}) as Record<string, unknown>;
  const id = noteSetID ?? preset;
  if (typeof id !== "string") throw new Error(`Invalid note set: ${id}`);
  return id;
}

function parseLabelStyles(json: unknown): DegreeLabelStyle[] {
  const { labelStyles, labelStyle } = (json ?? {}) as Record<string, unknown>;
  if (Array.isArray(labelStyles) && labelStyles.every(isDegreeLabelStyle)) {
    return degreeLabelStyles.filter((style) => labelStyles.includes(style));
  }
  if (isDegreeLabelStyle(labelStyle)) return [labelStyle];
  throw new Error(`Invalid label styles: ${labelStyles ?? labelStyle}`);
}
