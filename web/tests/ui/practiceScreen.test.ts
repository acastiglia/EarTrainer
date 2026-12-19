import { beforeEach, describe, expect, it } from "vitest";
import "../../src/ui";
import type { PracticeScreen } from "../../src/ui/practiceScreen";
import { Question, ScaleDegree } from "../../src/core";
import { FakeModel, FakeSession, mount, press } from "./fakes";

function setup(started = true) {
  const model = new FakeModel();
  const session = new FakeSession();
  session.hasStarted = started;
  const screen = mount(document.createElement("practice-screen") as PracticeScreen);
  screen.model = model;
  screen.session = session;
  return { model, session, screen };
}

function button(screen: HTMLElement, text: string): HTMLButtonElement {
  return [...screen.querySelectorAll("button")].find((candidate) => candidate.textContent === text)!;
}

describe("practice-screen", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("shows only the Start button before the session has started", () => {
    const { screen } = setup(false);
    expect(button(screen, "Start")).toBeDefined();
    expect(screen.querySelector(".question-panel")).toBeNull();
    expect(screen.querySelector("piano-keyboard")!.hasAttribute("hidden")).toBe(true);
  });

  it("unlocks audio, then starts the session, when Start is pressed", async () => {
    const { model, session, screen } = setup(false);
    button(screen, "Start").click();
    await Promise.resolve();
    await Promise.resolve();
    expect(model.unlockCalls).toBe(1);
    expect(session.startCalls).toBe(1);
    expect(screen.querySelector(".question-panel")).not.toBeNull();
    expect(button(screen, "Replay Note")).toBeDefined();
  });

  it("shows the key, score and prompt before answering", () => {
    const { screen } = setup();
    expect(screen.querySelector("h2")!.textContent).toBe("C major");
    expect(screen.querySelector(".score")!.textContent).toBe("0/0 correctStreak 0");
    expect(screen.querySelector(".feedback")!.textContent).toBe("Which note was it?");
    expect(screen.querySelector("[data-action=next]")).toBeNull();
  });

  it("shows correct feedback with the target label after a right answer", () => {
    const { session, screen } = setup();
    session.answer(64);
    const feedback = screen.querySelector(".feedback")!;
    expect(feedback.textContent).toContain("Correct");
    expect(feedback.textContent).toContain("The note was mi");
    expect(feedback.textContent).toContain("✓");
    expect(screen.querySelector(".score")!.textContent).toBe("1/1 correctStreak 1");
  });

  it("shows wrong feedback after a wrong answer and Next advances", () => {
    const { session, screen } = setup();
    session.answer(62);
    expect(screen.querySelector(".feedback")!.textContent).toContain("Not quite");
    expect(screen.querySelector(".feedback")!.textContent).toContain("✗");
    button(screen, "Next").click();
    expect(session.nextCalls).toBe(1);
    expect(screen.querySelector(".feedback")!.textContent).toBe("Which note was it?");
  });

  it("uses the label style for the target note", () => {
    const { model, session, screen } = setup();
    model.updateSettings({ labelStyles: ["number"] });
    session.answer(62);
    expect(screen.querySelector(".verdict")!.textContent).toContain("The note was 3");
  });

  it("appends the other chosen label styles in parentheses", () => {
    const { model, session, screen } = setup();
    model.updateSettings({ labelStyles: ["solfege", "number", "noteName"] });
    session.answer(62);
    expect(screen.querySelector(".verdict")!.textContent).toContain("The note was mi (3, E)");
  });

  it("falls back to solfège when no label style is chosen", () => {
    const { model, session, screen } = setup();
    model.updateSettings({ labelStyles: [] });
    session.answer(62);
    expect(screen.querySelector(".verdict")!.textContent).toContain("The note was mi");
  });

  it("sizes the keyboard from the setting and the question key", () => {
    const { model, screen } = setup();
    expect(screen.querySelectorAll(".piano-key.white")).toHaveLength(8);
    model.updateSettings({ keyboardRange: "twoOctaves" });
    expect(screen.querySelectorAll(".piano-key.white")).toHaveLength(15);
  });

  it("starts the one octave keyboard on a white key below a black key tonic", () => {
    const { model, session, screen } = setup();
    session.question = new Question(1, ScaleDegree.three, "question");
    model.updateSettings({});
    const pitches = [...screen.querySelectorAll<HTMLElement>(".piano-key")].map((key) => Number(key.dataset.pitch));
    expect(Math.min(...pitches)).toBe(60);
    expect(Math.max(...pitches)).toBe(74);
  });

  it("dims notes outside the preset unless turned off", () => {
    const { model, screen } = setup();
    const dimmed = () => screen.querySelectorAll(".piano-key.dimmed").length;
    expect(dimmed()).toBeGreaterThan(0);
    expect(screen.querySelector(`[data-pitch="${tonicKeyPitch(screen)}"]`)!.classList.contains("dimmed")).toBe(false);
    model.updateSettings({ dimUnusedKeys: false });
    expect(dimmed()).toBe(0);
  });

  it("forwards key presses to session.answer and colours the keyboard", () => {
    const { session, screen } = setup();
    screen.querySelector('[data-pitch="62"]')!.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(session.answers).toEqual([62]);
    expect(screen.querySelector('[data-pitch="62"]')!.classList.contains("wrong")).toBe(true);
  });

  it("replays through the buttons", () => {
    const { session, screen } = setup();
    button(screen, "Replay Note").click();
    button(screen, "Replay Key").click();
    expect(session.replayNoteCalls).toBe(1);
    expect(session.replayContextCalls).toBe(1);
  });

  it("changes the preset through the model", () => {
    const { model, screen } = setup();
    const select = screen.querySelector("select")!;
    select.value = "chromatic";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(model.updates).toEqual([{ preset: "chromatic" }]);
  });

  describe("shortcuts", () => {
    it("Space replays the note", () => {
      const { session } = setup();
      press(" ");
      expect(session.replayNoteCalls).toBe(1);
    });

    it("typing row keys answer from middle C", () => {
      const { session } = setup();
      press("a");
      expect(session.answers).toEqual([60]);
    });

    it("maps the typing row up to C5, ignoring case", () => {
      const { session } = setup();
      press("W");
      press("k");
      expect(session.answers).toEqual([61, 72]);
    });

    it("Enter goes next only once answered", () => {
      const { session } = setup();
      press("Enter");
      expect(session.nextCalls).toBe(0);
      session.answer(64);
      press("Enter");
      expect(session.nextCalls).toBe(1);
    });

    it("ignores unmapped keys", () => {
      const { session } = setup();
      press("q");
      expect(session.answers).toEqual([]);
    });

    it("ignores shortcuts with modifier keys", () => {
      const { session } = setup();
      press("a", { metaKey: true });
      press("a", { ctrlKey: true });
      press(" ", { altKey: true });
      expect(session.answers).toEqual([]);
      expect(session.replayNoteCalls).toBe(0);
    });

    it("ignores shortcuts typed into a form control", () => {
      const { session, screen } = setup();
      press("a", {}, screen.querySelector("select")!);
      expect(session.answers).toEqual([]);
    });

    it("ignores shortcuts before the session starts", () => {
      const { session } = setup(false);
      press(" ");
      press("a");
      expect(session.replayNoteCalls).toBe(0);
      expect(session.answers).toEqual([]);
    });

    it("ignores shortcuts while the screen is hidden", () => {
      const { session, screen } = setup();
      screen.hidden = true;
      press("a");
      expect(session.answers).toEqual([]);
    });

    it("stops listening once removed", () => {
      const { session, screen } = setup();
      screen.remove();
      press("a");
      expect(session.answers).toEqual([]);
    });
  });
});

function tonicKeyPitch(screen: HTMLElement): number {
  return Number(screen.querySelector<HTMLElement>(".piano-key.tonic")!.dataset.pitch);
}
