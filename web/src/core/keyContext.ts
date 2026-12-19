export type KeyContext = "cadence" | "drone";

export const keyContexts: readonly KeyContext[] = ["cadence", "drone"];

const titles: Record<KeyContext, string> = { cadence: "Cadence", drone: "Drone" };

export function isKeyContext(value: unknown): value is KeyContext {
  return keyContexts.includes(value as KeyContext);
}

export function keyContextTitle(context: KeyContext): string {
  return titles[context];
}
