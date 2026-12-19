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
