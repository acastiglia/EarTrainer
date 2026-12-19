import { beforeEach, describe, expect, it } from "vitest";
import "../../src/ui";
import type { PianoKeyboard } from "../../src/ui/pianoKeyboard";
import { mount } from "./fakes";

function keyboard(): PianoKeyboard {
  return mount(document.createElement("piano-keyboard") as PianoKeyboard);
}

function keyAt(element: HTMLElement, pitch: number): Element {
  return element.querySelector(`[data-pitch="${pitch}"]`)!;
}

describe("piano-keyboard", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("draws 15 white and 10 black keys", () => {
    const element = keyboard();
    expect(element.querySelectorAll(".piano-key.white")).toHaveLength(15);
    expect(element.querySelectorAll(".piano-key.black")).toHaveLength(10);
  });

  it("labels keys in the selected style and key", () => {
    const element = keyboard();
    element.key = 2;
    expect(keyAt(element, 62).getAttribute("aria-label")).toBe("do, D4");
    element.labelStyle = "number";
    expect(keyAt(element, 64).querySelector("text")!.textContent).toBe("2");
    element.labelStyle = "noteName";
    expect(keyAt(element, 66).querySelector("text")!.textContent).toBe("F♯");
  });

  it("marks tonics with bold text", () => {
    const element = keyboard();
    expect(keyAt(element, 60).classList.contains("tonic")).toBe(true);
    expect(keyAt(element, 72).classList.contains("tonic")).toBe(true);
    expect(keyAt(element, 60).querySelector("text")!.getAttribute("font-weight")).toBe("700");
    expect(keyAt(element, 62).classList.contains("tonic")).toBe(false);
    expect(keyAt(element, 62).querySelector("text")!.getAttribute("font-weight")).toBe("400");
  });

  it("lights pitches", () => {
    const element = keyboard();
    element.litPitches = new Set([64, 66]);
    expect(keyAt(element, 64).classList.contains("lit")).toBe(true);
    expect(keyAt(element, 66).classList.contains("lit")).toBe(true);
    expect(keyAt(element, 65).classList.contains("lit")).toBe(false);
  });

  it("fills the answered key green when correct and red when wrong", () => {
    const element = keyboard();
    element.answeredPitch = 64;
    element.answeredCorrectly = true;
    expect(keyAt(element, 64).classList.contains("correct")).toBe(true);
    element.answeredCorrectly = false;
    expect(keyAt(element, 64).classList.contains("wrong")).toBe(true);
  });

  it("answered state wins over lit", () => {
    const element = keyboard();
    element.litPitches = new Set([64]);
    element.answeredPitch = 64;
    expect(keyAt(element, 64).classList.contains("lit")).toBe(false);
  });

  it("emits key-press with the pitch on pointerdown", () => {
    const element = keyboard();
    const pitches: number[] = [];
    element.addEventListener("key-press", (event) => pitches.push((event as CustomEvent).detail.pitch));
    keyAt(element, 61).dispatchEvent(new Event("pointerdown", { bubbles: true }));
    keyAt(element, 72).querySelector("text")!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(pitches).toEqual([61, 72]);
  });
});
