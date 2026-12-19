import { describe, expect, it } from "vitest";
import { SeededRandomNumberGenerator, seededRandomSource } from "../src/core";

describe("SeededRandomNumberGenerator", () => {
  it("matches the SplitMix64 reference output for seed 0", () => {
    const generator = new SeededRandomNumberGenerator(0n);
    expect(generator.next()).toBe(0xe220a8397b1dcdafn);
    expect(generator.next()).toBe(0x6e789e6aa1b965f4n);
  });

  it("wraps the seed to 64 bits", () => {
    const wrapped = new SeededRandomNumberGenerator((1n << 64n) + 5n);
    expect(wrapped.next()).toBe(new SeededRandomNumberGenerator(5n).next());
  });

  it("produces floats in [0, 1)", () => {
    const generator = new SeededRandomNumberGenerator(42n);
    for (let index = 0; index < 1000; index++) {
      const value = generator.nextFloat();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("repeats for the same seed", () => {
    const a = seededRandomSource(7n);
    const b = seededRandomSource(7n);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
