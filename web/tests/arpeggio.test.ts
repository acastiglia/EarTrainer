import { describe, expect, it } from "vitest";
import { arpeggioEvents } from "../src/core";

describe("arpeggioEvents", () => {
  it("rises through do, mi, sol and do and holds the top", () => {
    const events = arpeggioEvents(2, 0.5);
    expect(events.map((event) => event.pitches)).toEqual([[62], [66], [69], [74]]);
    expect(events.map((event) => event.start)).toEqual([0, 0.5, 1, 1.5]);
    expect(events.map((event) => event.duration)).toEqual([0.5, 0.5, 0.5, 1]);
    expect(events.every((event) => event.level === 1 && !event.isSustained)).toBe(true);
  });
});
