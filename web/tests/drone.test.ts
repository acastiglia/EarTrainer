import { describe, expect, it } from "vitest";
import { droneEvents, droneHold, noteEvent } from "../src/core";

describe("Drone", () => {
  it("is a sustained tonic and fifth below the tonic", () => {
    expect(droneEvents(2, 1, 3)).toEqual([noteEvent([50, 57], 1, 3, 0.35, true)]);
  });

  it("holds for six seconds", () => {
    expect(droneHold).toBe(6);
  });
});
