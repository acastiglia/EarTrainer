import { describe, expect, it } from "vitest";
import { isKeyContext, keyContextTitle, keyContexts } from "../src/core";

describe("KeyContext", () => {
  it("has titles", () => {
    expect(keyContexts.map(keyContextTitle)).toEqual(["Cadence", "Drone"]);
  });

  it("recognises valid contexts only", () => {
    expect(isKeyContext("drone")).toBe(true);
    expect(isKeyContext("piano")).toBe(false);
    expect(isKeyContext(undefined)).toBe(false);
  });
});
