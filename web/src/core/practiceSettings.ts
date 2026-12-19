import { DegreeLabelStyle, DegreePreset, degreeLabelStyles, isDegreeLabelStyle, isDegreePreset } from "./labels";
import { KeyContext, isKeyContext } from "./keyContext";
import { KeyboardRange, isKeyboardRange } from "./keyboard";

export interface PracticeSettings {
  preset: DegreePreset;
  labelStyles: DegreeLabelStyle[];
  noteDuration: number;
  context: KeyContext;
  keyboardRange: KeyboardRange;
  dimUnusedKeys: boolean;
}

export const defaultPracticeSettings: Readonly<PracticeSettings> = {
  preset: "doMiSol",
  labelStyles: ["solfege"],
  noteDuration: 0.6,
  context: "cadence",
  keyboardRange: "oneOctave",
  dimUnusedKeys: true,
};

/**
 * Settings saved before `context`, `keyboardRange` or `dimUnusedKeys` existed fall back to their defaults,
 * and a legacy single `labelStyle` becomes a one-element `labelStyles`.
 */
export function parsePracticeSettings(json: unknown): PracticeSettings {
  const { preset, noteDuration, context, keyboardRange, dimUnusedKeys } = (json ?? {}) as Record<string, unknown>;
  if (!isDegreePreset(preset)) throw new Error(`Invalid preset: ${preset}`);
  const labelStyles = parseLabelStyles(json);
  if (typeof noteDuration !== "number" || !Number.isFinite(noteDuration)) {
    throw new Error(`Invalid note duration: ${noteDuration}`);
  }
  if (context !== undefined && !isKeyContext(context)) throw new Error(`Invalid context: ${context}`);
  if (keyboardRange !== undefined && !isKeyboardRange(keyboardRange)) {
    throw new Error(`Invalid keyboard range: ${keyboardRange}`);
  }
  if (dimUnusedKeys !== undefined && typeof dimUnusedKeys !== "boolean") {
    throw new Error(`Invalid dimUnusedKeys: ${dimUnusedKeys}`);
  }
  return {
    preset,
    labelStyles,
    noteDuration,
    context: context ?? defaultPracticeSettings.context,
    keyboardRange: keyboardRange ?? defaultPracticeSettings.keyboardRange,
    dimUnusedKeys: dimUnusedKeys ?? defaultPracticeSettings.dimUnusedKeys,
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
