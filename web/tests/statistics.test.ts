import { describe, expect, it } from "vitest";
import { ScaleDegree as D, Statistics, recordAccuracy } from "../src/core";

describe("Statistics", () => {
  it("starts empty and resets", () => {
    const stats = new Statistics();
    expect(stats.isEmpty).toBe(true);
    expect(recordAccuracy(stats.recordFor(D.one))).toBeUndefined();
    stats.record(D.one, D.one);
    expect(stats.isEmpty).toBe(false);
    stats.reset();
    expect(stats.isEmpty).toBe(true);
  });

  it("records attempts, correct answers and confusions", () => {
    const stats = new Statistics();
    stats.record(D.three, D.three);
    stats.record(D.three, D.four);
    stats.record(D.three, D.four);
    stats.record(D.three, D.five);

    const record = stats.recordFor(D.three);
    expect(record.attempts).toBe(4);
    expect(record.correct).toBe(1);
    expect(record.confusions).toEqual(new Map([[D.four, 2], [D.five, 1]]));
    expect(recordAccuracy(record)).toBeCloseTo(0.25, 9);
    expect(stats.recordFor(D.four).attempts).toBe(0);
  });

  it("does not let callers mutate stored records", () => {
    const stats = new Statistics();
    stats.record(D.three, D.four);
    stats.recordFor(D.three).confusions.set(D.five, 9);
    expect(stats.recordFor(D.three).confusions).toEqual(new Map([[D.four, 1]]));
  });

  it("ranks confusions by count and honours the limit", () => {
    const stats = new Statistics();
    for (let i = 0; i < 3; i++) stats.record(D.seven, D.one);
    for (let i = 0; i < 5; i++) stats.record(D.three, D.four);
    stats.record(D.five, D.six);
    stats.record(D.one, D.one);

    expect(stats.mostCommonConfusions(2)).toEqual([
      { expected: D.three, answered: D.four, count: 5 },
      { expected: D.seven, answered: D.one, count: 3 },
    ]);
    expect(stats.mostCommonConfusions(10)).toHaveLength(3);
    expect(stats.mostCommonConfusions(0)).toEqual([]);
    expect(new Statistics().mostCommonConfusions(3)).toEqual([]);
  });

  it("orders ties by expected degree, then answered degree", () => {
    const stats = new Statistics();
    stats.record(D.five, D.six);
    stats.record(D.three, D.five);
    stats.record(D.three, D.four);
    stats.record(D.one, D.seven);

    expect(stats.mostCommonConfusions(10).map(({ expected, answered }) => [expected, answered])).toEqual([
      [D.one, D.seven],
      [D.three, D.four],
      [D.three, D.five],
      [D.five, D.six],
    ]);
  });

  it("round-trips through JSON", () => {
    const stats = new Statistics();
    stats.record(D.three, D.four);
    stats.record(D.five, D.five);
    const restored = Statistics.fromJSON(JSON.parse(JSON.stringify(stats)));
    expect(restored).toEqual(stats);
  });

  it("serialises to a plain object", () => {
    const stats = new Statistics();
    stats.record(D.three, D.four);
    stats.record(D.three, D.three);
    expect(stats.toJSON()).toEqual({
      records: { "4": { attempts: 2, correct: 1, confusions: { "5": 1 } } },
    });
  });

  it("rejects invalid stored data", () => {
    expect(() => Statistics.fromJSON({ records: { "12": { attempts: 1, correct: 0, confusions: {} } } })).toThrow();
    expect(() => Statistics.fromJSON({ records: { "1": { attempts: -1, correct: 0, confusions: {} } } })).toThrow();
  });
});
