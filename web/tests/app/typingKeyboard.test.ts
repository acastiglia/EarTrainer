import { describe, expect, it } from "vitest";
import { pitchForTypedKey } from "../../src/app/typingKeyboard";

describe("pitchForTypedKey", () => {
  it("maps the home row and its black keys to C4 through C5", () => {
    const pitches = [..."awsedftgyhujk"].map(pitchForTypedKey);
    expect(pitches).toEqual([60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72]);
  });

  it("ignores case", () => {
    expect(pitchForTypedKey("S")).toBe(62);
  });

  it("returns undefined for other keys", () => {
    expect(pitchForTypedKey("z")).toBeUndefined();
    expect(pitchForTypedKey("Enter")).toBeUndefined();
    expect(pitchForTypedKey("")).toBeUndefined();
  });
});
