export type KeyContext = "cadence" | "drone";

export const keyContexts: readonly KeyContext[] = ["cadence", "drone"];

const titles: Record<KeyContext, string> = { cadence: "Cadence", drone: "Drone" };

export function isKeyContext(value: unknown): value is KeyContext {
  return keyContexts.includes(value as KeyContext);
}

export function keyContextTitle(context: KeyContext): string {
  return titles[context];
}

/** The context free practice asks for: one, or "random", a context drawn for each block of questions. */
export type ContextChoice = KeyContext | "random";

export const contextChoices: readonly ContextChoice[] = [...keyContexts, "random"];

export function isContextChoice(value: unknown): value is ContextChoice {
  return contextChoices.includes(value as ContextChoice);
}

export function contextChoiceTitle(choice: ContextChoice): string {
  return choice === "random" ? "Random" : titles[choice];
}
