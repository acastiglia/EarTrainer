import { beforeEach, describe, expect, it } from "vitest";
import "../../src/ui";
import type { PracticeScreen } from "../../src/ui/practiceScreen";
import { Question, ScaleDegree, makeNoteSet } from "../../src/core";
import type { NoteSetEditor } from "../../src/ui/noteSetEditor";
import type { SessionRecord } from "../../src/core";
import { sampleSessionRecord } from "../app/fakes";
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

  it("shows the options card and Start before the session has started", () => {
    const { screen } = setup(false);
    expect(button(screen, "Start")).toBeDefined();
    expect(screen.querySelector("h2")!.textContent).toBe("Practice");
    const keyOptions = [...screen.querySelectorAll<HTMLOptionElement>("[data-role=practiceKey] option")];
    expect(keyOptions.map((option) => option.textContent).slice(0, 3)).toEqual(["Random", "C major", "D♭ major"]);
    expect(keyOptions).toHaveLength(13);
    expect(screen.querySelector<HTMLSelectElement>("[data-role=practiceKey]")!.value).toBe("random");
    expect(screen.querySelector<HTMLSelectElement>("[data-role=questionCount]")!.value).toBe("20");
    expect(screen.querySelector<HTMLSelectElement>("[data-role=noteSet]")!.value).toBe("doMiSol");
    expect([...screen.querySelectorAll("[data-role=noteSet] option")].map((option) => option.textContent)).toEqual([
      "Do, Mi, Sol", "Do, Mi, Sol, Do", "Do, Mi, Fa, Sol, Ti", "Do, Re, Mi, Fa", "Sol, La, Ti, Do", "Diatonic", "Chromatic",
      "New Note Set…",
    ]);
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

  it("updates the settings from the start screen", () => {
    const { model, screen } = setup(false);
    const change = (role: string, value: string) => {
      const select = screen.querySelector<HTMLSelectElement>(`[data-role=${role}]`)!;
      select.value = value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    };
    change("practiceKey", "4");
    change("questionCount", "unlimited");
    change("practiceKey", "random");
    change("noteSet", "diatonic");
    expect(model.updates).toEqual([
      { practiceKey: 4 },
      { questionCount: null },
      { practiceKey: "random" },
      { noteSetID: "diatonic" },
    ]);
  });

  describe("note sets", () => {
    const miFaTi = makeNoteSet("custom-1", "Mi, Fa, Ti", [{ degree: 4, octave: 0 }, { degree: 5, octave: 0 }, { degree: 11, octave: 0 }])!;
    const withUpperRe = makeNoteSet("custom-2", "Do, Re", [{ degree: 0, octave: 0 }, { degree: 2, octave: 1 }])!;
    const picker = (screen: HTMLElement) => screen.querySelector<HTMLSelectElement>("[data-role=noteSet]")!;
    const editor = (screen: HTMLElement) => screen.querySelector("note-set-editor") as NoteSetEditor;
    const choose = (screen: HTMLElement, value: string) => {
      picker(screen).value = value;
      picker(screen).dispatchEvent(new Event("change", { bubbles: true }));
    };

    it("groups built-in sets, then the learner's own, then New Note Set…", () => {
      const { model, screen } = setup(false);
      model.saveNoteSet(miFaTi);
      const groups = [...picker(screen).querySelectorAll("optgroup")];
      expect(groups.map((group) => group.label)).toEqual(["Built-in", "My Note Sets"]);
      expect(groups[0].querySelectorAll("option")).toHaveLength(7);
      expect([...groups[1].querySelectorAll("option")].map((option) => option.textContent)).toEqual(["Mi, Fa, Ti"]);
      expect(picker(screen).lastElementChild!.textContent).toBe("New Note Set…");
      expect(picker(screen).querySelector<HTMLOptionElement>("option[selected]")!.value).toBe("custom-1");
    });

    it("leaves out the learner's group when there are no custom sets", () => {
      const { screen } = setup(false);
      expect([...picker(screen).querySelectorAll("optgroup")].map((group) => group.label)).toEqual(["Built-in"]);
    });

    it("shows Edit only while a custom set is selected", () => {
      const { model, screen } = setup(false);
      expect(screen.querySelector("[data-action=edit-note-set]")).toBeNull();
      model.saveNoteSet(miFaTi);
      expect(button(screen, "Edit")).toBeDefined();
      choose(screen, "diatonic");
      expect(screen.querySelector("[data-action=edit-note-set]")).toBeNull();
    });

    it("selects a custom set from the picker", () => {
      const { model, screen } = setup(false);
      model.saveNoteSet(miFaTi);
      choose(screen, "doMiSol");
      choose(screen, "custom-1");
      expect(model.settings.noteSetID).toBe("custom-1");
    });

    it("opens an empty editor for New Note Set… and keeps the current selection", () => {
      const { model, screen } = setup(false);
      choose(screen, "new");
      expect(editor(screen).isOpen).toBe(true);
      expect(editor(screen).querySelector("h2")!.textContent).toBe("New Note Set");
      expect(model.updates).toEqual([]);
      expect(picker(screen).value).toBe("doMiSol");
    });

    it("opens the editor on the selected set with Edit", () => {
      const { model, screen } = setup(false);
      model.saveNoteSet(miFaTi);
      button(screen, "Edit").click();
      expect(editor(screen).isOpen).toBe(true);
      expect(editor(screen).querySelector<HTMLInputElement>("[name=title]")!.value).toBe("Mi, Fa, Ti");
    });

    it("offers custom sets but not New Note Set… during a question", () => {
      const { model, screen } = setup();
      model.saveNoteSet(miFaTi);
      const titles = [...picker(screen).querySelectorAll("option")].map((option) => option.textContent);
      expect(titles).toContain("Mi, Fa, Ti");
      expect(titles).not.toContain("New Note Set…");
    });

    it("shows two octaves while the set has an octave-1 note other than upper do", () => {
      const { model, screen } = setup();
      model.saveNoteSet(withUpperRe);
      expect(screen.querySelectorAll(".piano-key.white")).toHaveLength(15);
      choose(screen, "doMiSolDo");
      expect(screen.querySelectorAll(".piano-key.white")).toHaveLength(8);
    });
  });

  it("shows the question number without a limit when unlimited", () => {
    const { session, screen } = setup();
    session.questionCount = null;
    session.questionNumber = 3;
    session.answer(64);
    expect(screen.querySelector(".score span")!.textContent).toBe("Question 3");
  });

  it("ends the session with the End button", () => {
    const { session, screen } = setup();
    button(screen, "End").click();
    expect(session.endCalls).toBe(1);
  });

  it("labels Next as Finish on the last question", () => {
    const { session, screen } = setup();
    session.questionNumber = 20;
    session.answer(64);
    expect(button(screen, "Finish")).toBeDefined();
    expect(screen.querySelector("[data-action=next]")!.textContent).toBe("Finish");
  });

  describe("finished", () => {
    function finished(correct: number, wrong: number, questionCount: number | null = 20) {
      const context = setup();
      for (let index = 0; index < correct + wrong; index++) {
        context.session.answeredPitch = undefined;
        context.session.answer(index < correct ? 64 : 62);
      }
      context.session.questionCount = questionCount;
      context.session.end();
      return context;
    }

    it("summarises a completed session and hides the keyboard", () => {
      const { screen } = finished(3, 1, 4);
      expect(screen.querySelector("h2")!.textContent).toBe("Session complete");
      expect(screen.querySelector(".result")!.textContent).toBe("3 of 4 correct (75%)");
      expect(screen.querySelector(".score")!.textContent).toBe("Best streak 3");
      expect(screen.querySelector(".question-panel")).toBeNull();
      expect(screen.querySelector("piano-keyboard")!.hasAttribute("hidden")).toBe(true);
    });

    it("says the session ended when stopped before the limit", () => {
      const { screen } = finished(1, 0);
      expect(screen.querySelector("h2")!.textContent).toBe("Session ended");
    });

    it("says the session ended when unlimited", () => {
      const { screen } = finished(2, 0, null);
      expect(screen.querySelector("h2")!.textContent).toBe("Session ended");
    });

    it("reports when nothing was answered", () => {
      const { screen } = finished(0, 0);
      expect(screen.querySelector(".result")!.textContent).toBe("No questions answered");
      expect(screen.querySelector(".score")).toBeNull();
    });

    it("Done returns to the start screen", () => {
      const { session, screen } = finished(1, 0);
      button(screen, "Done").click();
      expect(session.resetCalls).toBe(1);
      expect(button(screen, "Start")).toBeDefined();
    });

    it("Practice Again unlocks audio, resets and starts", async () => {
      const { model, session, screen } = finished(1, 0);
      button(screen, "Practice Again").click();
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
      expect(model.unlockCalls).toBe(1);
      expect(session.resetCalls).toBe(1);
      expect(session.startCalls).toBe(1);
      expect(screen.querySelector(".question-panel")).not.toBeNull();
    });

    it("ignores shortcuts and key presses", () => {
      const { session, screen } = finished(1, 0);
      press("a");
      press("Enter");
      press("Escape");
      expect(session.answers).toHaveLength(1);
      expect(session.nextCalls).toBe(0);
      expect(session.endCalls).toBe(1);
      screen.querySelector("piano-keyboard")!.dispatchEvent(
        new CustomEvent("key-press", { detail: { pitch: 60 } }),
      );
      expect(session.answers).toHaveLength(1);
    });
  });

  it("shows the key, score and prompt before answering", () => {
    const { screen } = setup();
    expect(screen.querySelector("h2")!.textContent).toBe("C major");
    expect(screen.querySelector(".score")!.textContent).toBe("Question 1 of 200/0 correctStreak 0");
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
    expect(screen.querySelector(".score")!.textContent).toBe("Question 1 of 201/1 correctStreak 1");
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

  it("dims notes outside the note set unless turned off", () => {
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

  it("offers Replay Arpeggio only when the arpeggio option is on", () => {
    const { model, session, screen } = setup();
    expect(screen.querySelector('[data-action="replay-arpeggio"]')).toBeNull();
    model.updateSettings({ playKeyArpeggio: true });
    button(screen, "Replay Arpeggio").click();
    expect(session.replayArpeggioCalls).toBe(1);
  });

  it("changes the note set through the model", () => {
    const { model, screen } = setup();
    const select = screen.querySelector("select")!;
    select.value = "chromatic";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(model.updates).toEqual([{ noteSetID: "chromatic" }]);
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

    it("Escape ends the session", () => {
      const { session } = setup();
      press("Escape");
      expect(session.endCalls).toBe(1);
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
      press("Escape");
      expect(session.endCalls).toBe(0);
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

describe("practice-screen summary of the session history", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  function summary(history: SessionRecord[], record = history.at(-1), model = new FakeModel()) {
    const context = setup();
    context.screen.model = model;
    for (const entry of history) model.recordSession(entry);
    context.session.sessionRecord = record;
    context.session.end();
    return context.screen;
  }

  const text = (screen: HTMLElement, selector: string) => screen.querySelector(selector)?.textContent;

  it("says when this is the first session of the exercise", () => {
    const screen = summary([sampleSessionRecord("a")]);
    expect(text(screen, ".comparison")).toBe("Your first Do, Mi, Sol session with a cadence");
  });

  it("compares with the mean of recent sessions", () => {
    const screen = summary([sampleSessionRecord("a", 2), sampleSessionRecord("b", 3), sampleSessionRecord("c", 4)]);
    expect(text(screen, ".comparison")).toBe("80%, up from 50% over your last 2 Do, Mi, Sol sessions with a cadence");
  });

  it("compares with a single earlier session with a drone", () => {
    const drone = (record: SessionRecord): SessionRecord => ({ ...record, settings: { ...record.settings, context: "drone" } });
    const screen = summary([drone(sampleSessionRecord("a", 4)), drone(sampleSessionRecord("b", 2))]);
    expect(text(screen, ".comparison")).toBe("40%, down from 80% in your last Do, Mi, Sol session with a drone");
  });

  it("says when the score is level with recent sessions", () => {
    const screen = summary([sampleSessionRecord("a", 4), sampleSessionRecord("b", 4)]);
    expect(text(screen, ".comparison")).toBe("80%, level with your last Do, Mi, Sol session with a cadence");
  });

  it("escapes the note set's title", () => {
    const record = sampleSessionRecord("a");
    record.settings.noteSet.title = "<b>Mine</b>";
    const screen = summary([record]);
    expect(screen.querySelector(".comparison b")).toBeNull();
    expect(text(screen, ".comparison")).toBe("Your first <b>Mine</b> session with a cadence");
  });

  it("shows a personal best only when there is one", () => {
    expect(text(summary([sampleSessionRecord("a", 3), sampleSessionRecord("b", 4)]), ".personal-best")).toBe("New personal best");
    expect(text(summary([sampleSessionRecord("a", 4), sampleSessionRecord("b", 4)]), ".personal-best")).toBeUndefined();
  });

  it("doesn't compare a short session", () => {
    const screen = summary([sampleSessionRecord("a", 3), sampleSessionRecord("b", 4, 4)]);
    expect(screen.querySelector(".comparison")).toBeNull();
    expect(screen.querySelector(".personal-best")).toBeNull();
  });

  it("lists the degrees that moved", () => {
    const screen = summary([sampleSessionRecord("a", 10, 20), sampleSessionRecord("b", 20, 20)]);
    const items = [...screen.querySelectorAll(".moved-degrees li")].map((item) => item.textContent);
    expect(items).toEqual(["mi: 50% → 100%"]);
  });

  it("names the degrees that moved by number with number labels", () => {
    const model = new FakeModel();
    model.settings.labelStyles = ["number", "solfege"];
    const screen = summary([sampleSessionRecord("a", 10, 20), sampleSessionRecord("b", 20, 20)], undefined, model);
    expect(text(screen, ".moved-degrees li")).toBe("3: 50% → 100%");
  });

  it("shows nothing from the history without a record", () => {
    const { model, session, screen } = setup();
    model.recordSession(sampleSessionRecord("a"));
    session.end();
    expect(screen.querySelector(".comparison")).toBeNull();
    expect(screen.querySelector(".moved-degrees")).toBeNull();
  });
});
