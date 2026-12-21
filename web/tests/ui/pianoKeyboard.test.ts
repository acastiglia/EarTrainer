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

  it("draws 15 white and 10 black keys over two octaves by default", () => {
    const element = keyboard();
    expect(element.querySelectorAll(".piano-key.white")).toHaveLength(15);
    expect(element.querySelectorAll(".piano-key.black")).toHaveLength(10);
  });

  it("draws only the keys in the range", () => {
    const element = keyboard();
    element.range = { lowest: 60, highest: 72 };
    expect(element.querySelectorAll(".piano-key.white")).toHaveLength(8);
    expect(element.querySelectorAll(".piano-key.black")).toHaveLength(5);
    expect(element.querySelector('[data-pitch="73"]')).toBeNull();
  });

  it("labels keys in the selected style and key", () => {
    const element = keyboard();
    element.key = 2;
    expect(keyAt(element, 62).getAttribute("aria-label")).toBe("do, D4");
    element.labelStyles = ["number"];
    expect(keyAt(element, 64).querySelector("text")!.textContent).toBe("2");
    element.labelStyles = ["noteName"];
    expect(keyAt(element, 66).querySelector("text")!.textContent).toBe("F♯");
  });

  it("stacks every chosen label in style order, last chosen lowest", () => {
    const element = keyboard();
    element.labelStyles = ["noteName", "solfege"];
    const texts = [...keyAt(element, 64).querySelectorAll("text")];
    expect(texts.map((text) => text.textContent)).toEqual(["mi", "E"]);
    expect(Number(texts[0].getAttribute("y"))).toBeLessThan(Number(texts[1].getAttribute("y")));
    expect(keyAt(element, 64).getAttribute("aria-label")).toBe("mi, E, E4");
  });

  it("shrinks the font when several labels are shown", () => {
    const element = keyboard();
    const size = () => Number(keyAt(element, 64).querySelector("text")!.getAttribute("font-size"));
    const single = size();
    element.labelStyles = ["solfege", "number"];
    expect(size()).toBeLessThan(single);
  });

  it("shows no labels when none are chosen", () => {
    const element = keyboard();
    element.labelStyles = [];
    expect(element.querySelector("text")).toBeNull();
    expect(keyAt(element, 64).getAttribute("aria-label")).toBe("E4");
  });

  it("highlights the same pitch class when the answer is outside the visible range", () => {
    const element = keyboard();
    element.range = { lowest: 62, highest: 74 };
    element.answeredPitch = 60;
    element.answeredCorrectly = false;
    expect(keyAt(element, 72).classList.contains("wrong")).toBe(true);
    expect(element.querySelectorAll(".wrong")).toHaveLength(1);
  });

  it("highlights the exact key when the answer is visible even if its pitch class repeats", () => {
    const element = keyboard();
    element.range = { lowest: 60, highest: 72 };
    element.answeredPitch = 72;
    element.answeredCorrectly = true;
    expect(keyAt(element, 72).classList.contains("correct")).toBe(true);
    expect(keyAt(element, 60).classList.contains("correct")).toBe(false);
  });

  it("marks tonics with bold text", () => {
    const element = keyboard();
    expect(keyAt(element, 60).classList.contains("tonic")).toBe(true);
    expect(keyAt(element, 72).classList.contains("tonic")).toBe(true);
    expect(keyAt(element, 60).querySelector("text")!.getAttribute("font-weight")).toBe("700");
    expect(keyAt(element, 62).classList.contains("tonic")).toBe(false);
    expect(keyAt(element, 62).querySelector("text")!.getAttribute("font-weight")).toBe("400");
  });

  it("dims keys for degrees outside the active set", () => {
    const element = keyboard();
    element.key = 2;
    element.activeDegrees = new Set([0, 4, 7]);
    expect(keyAt(element, 62).classList.contains("dimmed")).toBe(false);
    expect(keyAt(element, 66).classList.contains("dimmed")).toBe(false);
    expect(keyAt(element, 64).classList.contains("dimmed")).toBe(true);
    expect(keyAt(element, 63).classList.contains("dimmed")).toBe(true);
    element.litPitches = new Set([64]);
    element.answeredPitch = 63;
    expect(keyAt(element, 64).classList.contains("dimmed")).toBe(false);
    expect(keyAt(element, 63).classList.contains("dimmed")).toBe(false);
    element.activeDegrees = undefined;
    expect(element.querySelectorAll(".dimmed")).toHaveLength(0);
  });

  it("labels dimmed keys only in their accessible names, and shows the label once lit or answered", () => {
    const element = keyboard();
    element.key = 2;
    element.activeDegrees = new Set([0, 4, 7]);
    expect(keyAt(element, 62).querySelector("text")!.textContent).toBe("do");
    expect(keyAt(element, 64).querySelector("text")).toBeNull();
    expect(keyAt(element, 64).getAttribute("aria-label")).toBe("re, E4");
    element.litPitches = new Set([64]);
    element.answeredPitch = 63;
    expect(keyAt(element, 64).querySelector("text")!.textContent).toBe("re");
    expect(keyAt(element, 63).querySelector("text")!.textContent).toBe("ra");
    element.activeDegrees = undefined;
    expect(keyAt(element, 65).querySelector("text")!.textContent).toBe("me");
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
