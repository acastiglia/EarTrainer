import { DegreeLabelStyle, DegreePreset, isDegreeLabelStyle, isDegreePreset } from "./labels";
import { KeyContext, isKeyContext } from "./keyContext";

export interface PracticeSettings {
  preset: DegreePreset;
  labelStyle: DegreeLabelStyle;
  noteDuration: number;
  context: KeyContext;
}

export const defaultPracticeSettings: Readonly<PracticeSettings> = {
  preset: "doMiSol",
  labelStyle: "solfege",
  noteDuration: 0.6,
  context: "cadence",
};

/** Settings saved before `context` existed fall back to the default context. */
export function parsePracticeSettings(json: unknown): PracticeSettings {
  const { preset, labelStyle, noteDuration, context } = (json ?? {}) as Record<string, unknown>;
  if (!isDegreePreset(preset)) throw new Error(`Invalid preset: ${preset}`);
  if (!isDegreeLabelStyle(labelStyle)) throw new Error(`Invalid label style: ${labelStyle}`);
  if (typeof noteDuration !== "number" || !Number.isFinite(noteDuration)) {
    throw new Error(`Invalid note duration: ${noteDuration}`);
  }
  if (context !== undefined && !isKeyContext(context)) throw new Error(`Invalid context: ${context}`);
  return { preset, labelStyle, noteDuration, context: context ?? defaultPracticeSettings.context };
}
