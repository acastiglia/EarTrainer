export const keyboardRange = { lowest: 60, highest: 84 } as const;

export function keyboardContains(midi: number): boolean {
  return midi >= keyboardRange.lowest && midi <= keyboardRange.highest;
}
