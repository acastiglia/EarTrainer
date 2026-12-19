import { describe, expect, it } from "vitest";
import { cadenceEvents } from "../src/core";

describe("Cadence", () => {
  it("builds the chord pitches in C", () => {
    expect(cadenceEvents(0, 0.5).map((event) => event.pitches)).toEqual([
      [48, 60, 64, 67],
      [53, 60, 65, 69],
      [55, 59, 62, 67],
      [48, 60, 64, 67],
    ]);
  });

  it("follows the tonic", () => {
    expect(cadenceEvents(7, 0.5)[0].pitches).toEqual([55, 67, 71, 74]);
  });

  it("places one chord per note duration", () => {
    const events = cadenceEvents(0, 0.5);
    expect(events.map((event) => event.start)).toEqual([0, 0.5, 1, 1.5]);
    expect(events.map((event) => event.duration)).toEqual([0.5, 0.5, 0.5, 0.5]);
  });
});
