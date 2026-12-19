import { DegreeLabelStyle, DegreePreset, degreeLabelStyles, isDegreeLabelStyle, isDegreePreset } from "./labels";
import { KeyContext, isKeyContext } from "./keyContext";
import { KeyboardRange, isKeyboardRange } from "./keyboard";

export interface PracticeSettings {
  preset: DegreePreset;
  labelStyles: DegreeLabelStyle[];
  noteDuration: number;
  context: KeyContext;
  keyboardRange: KeyboardRange;
}

export const defaultPracticeSettings: Readonly<PracticeSettings> = {
  preset: "doMiSol",
  labelStyles: ["solfege"],
  noteDuration: 0.6,
  context: "cadence",
  keyboardRange: "oneOctave",
};

/**
 * Settings saved before `context` or `keyboardRange` existed fall back to their defaults,
 * and a legacy single `labelStyle` becomes a one-element `labelStyles`.
 */
export function parsePracticeSettings(json: unknown): PracticeSettings {
  const { preset, noteDuration, context, keyboardRange } = (json ?? {}) as Record<string, unknown>;
  if (!isDegreePreset(preset)) throw new Error(`Invalid preset: ${preset}`);
  const labelStyles = parseLabelStyles(json);
  if (typeof noteDuration !== "number" || !Number.isFinite(noteDuration)) {
    throw new Error(`Invalid note duration: ${noteDuration}`);
  }
  if (context !== undefined && !isKeyContext(context)) throw new Error(`Invalid context: ${context}`);
  if (keyboardRange !== undefined && !isKeyboardRange(keyboardRange)) {
    throw new Error(`Invalid keyboard range: ${keyboardRange}`);
  }
  return {
    preset,
    labelStyles,
    noteDuration,
    context: context ?? defaultPracticeSettings.context,
    keyboardRange: keyboardRange ?? defaultPracticeSettings.keyboardRange,
  };
}

function parseLabelStyles(json: unknown): DegreeLabelStyle[] {
  const { labelStyles, labelStyle } = (json ?? {}) as Record<string, unknown>;
  if (Array.isArray(labelStyles) && labelStyles.every(isDegreeLabelStyle)) {
    return degreeLabelStyles.filter((style) => labelStyles.includes(style));
  }
  if (isDegreeLabelStyle(labelStyle)) return [labelStyle];
  throw new Error(`Invalid label styles: ${labelStyles ?? labelStyle}`);
}
