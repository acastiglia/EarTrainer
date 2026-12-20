import { SeededRandomNumberGenerator } from "./seededRandomNumberGenerator";

/** Returns a number in [0, 1), like `Math.random`. */
export type RandomSource = () => number;

export const systemRandomSource: RandomSource = () => {
  const [value] = crypto.getRandomValues(new Uint32Array(1));
  return value / 2 ** 32;
};

export function seededRandomSource(seed: bigint): RandomSource {
  const generator = new SeededRandomNumberGenerator(seed);
  return () => generator.nextFloat();
}

export function randomElement<T>(items: readonly T[], random: RandomSource): T {
  return items[Math.floor(random() * items.length)];
}

/** One of `items`, each as likely as its weight; the last if rounding leaves none. `items` must not be empty. */
export function weightedElement<T>(items: readonly T[], weightOf: (item: T) => number, random: RandomSource): T {
  const total = items.reduce((sum, item) => sum + weightOf(item), 0);
  let pick = random() * total;
  for (const item of items) {
    if (pick < weightOf(item)) return item;
    pick -= weightOf(item);
  }
  return items[items.length - 1];
}
