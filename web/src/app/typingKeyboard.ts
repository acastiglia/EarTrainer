import type { Pitch } from "../core";

const typingRow = "awsedftgyhujk";
const lowestPitch: Pitch = 60;

export function pitchForTypedKey(key: string): Pitch | undefined {
  if (key.length !== 1) return undefined;
  const index = typingRow.indexOf(key.toLowerCase());
  return index < 0 ? undefined : lowestPitch + index;
}
