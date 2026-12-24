import { beforeEach, describe, expect, it } from "vitest";
import "../../src/ui";
import type { PracticeScreen } from "../../src/ui/practiceScreen";
import { ScaleDegree, fixedUtcOffset, makeNoteSet, scaleDegrees } from "../../src/core";
import type { NoteSetEditor } from "../../src/ui/noteSetEditor";
import type { Lesson, Course, SessionRecord } from "../../src/core";
import { FakeStorage, lessonSessionRecord, otherCourse, passingSessions, sampleSessionRecord } from "../app/fakes";
import { PracticePath } from "../../src/app/practicePath";
import type { PracticeMode } from "../../src/app/storage";
import { FakeModel, FakeSession, mount, press } from "./fakes";

function setup(started = true, mode: PracticeMode = "free", courses?: readonly Course[]) {
  const model = new FakeModel(courses);
  model.setPracticeMode(mode);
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

/** A button by its accessible name, for buttons whose visible title is shorter. */
function named(screen: HTMLElement, name: string): HTMLButtonElement | null {
  return screen.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);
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
    expect(named(screen, "Replay the note")).not.toBeNull();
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
    expect(screen.querySelector("[role=progressbar]")).toBeNull();
    expect(screen.querySelector(".progress-count")!.textContent).toBe("Question 3");
    expect(screen.querySelector(".progress-count")!.getAttribute("aria-label")).toBe("Question 3, 1 correct");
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

    it("leads with the share of notes right once an answer earned partial credit", () => {
      const { session, screen } = setup();
      for (const credit of [1, 1, 2 / 3, 0]) session.score.record(credit);
      session.end();
      expect(screen.querySelector(".result")!.textContent).toBe("67% right");
      expect(screen.querySelector(".score")!.textContent).toBe("2 of 4 fully right · Best streak 2");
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

  it("shows the key, progress and prompt before answering", () => {
    const { screen } = setup();
    expect(screen.querySelector("h2")!.textContent).toBe("C major");
    const bar = screen.querySelector("[role=progressbar]")!;
    expect(bar.getAttribute("aria-label")).toBe("Session progress");
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("20");
    expect(bar.getAttribute("aria-valuenow")).toBe("0");
    expect(bar.getAttribute("aria-valuetext")).toBe("Question 1 of 20, 0 correct");
    expect(screen.querySelector(".session-progress")!.textContent).toBe("");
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
    const bar = screen.querySelector("[role=progressbar]")!;
    expect(bar.getAttribute("aria-valuenow")).toBe("1");
    expect(bar.getAttribute("aria-valuetext")).toBe("Question 1 of 20, 1 correct");
    expect(bar.querySelector<HTMLElement>(".progress-correct")!.style.width).toBe("5%");
    expect(bar.querySelector<HTMLElement>(".progress-missed")!.style.width).toBe("0%");
  });

  it("fills the progress bar by each answer's credit", () => {
    const { session, screen } = setup();
    session.score.record(1 / 2);
    session.score.record(1);
    session.changed();
    const bar = screen.querySelector("[role=progressbar]")!;
    expect(bar.getAttribute("aria-valuetext")).toBe("Question 1 of 20, 75% right");
    expect(bar.querySelector<HTMLElement>(".progress-correct")!.style.width).toBe("7.5%");
    expect(bar.querySelector<HTMLElement>(".progress-missed")!.style.width).toBe("2.5%");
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
    session.item = { id: "question", key: 1, given: [], expected: [{ degree: ScaleDegree.three, octave: 0 }] };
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

  it("shows a streak only from three right in a row", () => {
    const { session, screen } = setup();
    const streak = () => screen.querySelector(".streak")?.textContent ?? null;
    session.answer(64);
    session.next();
    session.answer(64);
    expect(streak()).toBeNull();
    session.next();
    session.answer(64);
    expect(streak()).toBe("3 in a row");
    session.next();
    session.answer(62);
    expect(streak()).toBeNull();
  });

  it("marks missed answers in the progress bar", () => {
    const { session, screen } = setup();
    session.answer(62);
    session.next();
    session.answer(64);
    const bar = screen.querySelector("[role=progressbar]")!;
    expect(bar.querySelector<HTMLElement>(".progress-correct")!.style.width).toBe("5%");
    expect(bar.querySelector<HTMLElement>(".progress-missed")!.style.width).toBe("5%");
  });

  it("replays through one row of short buttons with full accessible names", () => {
    const { session, screen } = setup();
    const row = screen.querySelector(".replay-row")!;
    expect([...row.querySelectorAll("button")].map((each) => each.textContent)).toEqual(["Replay", "Key", "Chord"]);
    expect([...row.querySelectorAll("button")].map((each) => each.getAttribute("aria-label"))).toEqual([
      "Replay the note", "Replay the key", "Replay the chord",
    ]);
    named(screen, "Replay the note")!.click();
    named(screen, "Replay the key")!.click();
    expect(session.replayNoteCalls).toBe(1);
    expect(session.replayContextCalls).toBe(1);
  });

  it("hides the question, in its place, while a new key is introduced", () => {
    const { session, screen } = setup();
    session.isIntroducingKey = true;
    session.dispatchEvent(new Event("change"));
    expect(screen.querySelector(".feedback")!.textContent).toBe("Listen to the new key");
    for (const part of screen.querySelectorAll(".question-part")) expect(part.classList.contains("unrevealed")).toBe(true);
    session.isIntroducingKey = false;
    session.dispatchEvent(new Event("change"));
    expect(screen.querySelector(".feedback")!.textContent).toBe("Which note was it?");
    expect(screen.querySelector(".unrevealed")).toBeNull();
  });

  it("offers the chord replay only when the arpeggio option is on", () => {
    const { model, session, screen } = setup();
    model.updateSettings({ playKeyArpeggio: false });
    expect(screen.querySelector('[data-action="replay-arpeggio"]')).toBeNull();
    model.updateSettings({ playKeyArpeggio: true });
    named(screen, "Replay the chord")!.click();
    expect(session.replayArpeggioCalls).toBe(1);
  });

  it("labels only the exercise's keys while dimming is on, and every key when it is off", () => {
    const { model, screen } = setup();
    const labelled = () =>
      [...screen.querySelectorAll<HTMLElement>(".piano-key")].filter((key) => key.querySelector("text")).map((key) => Number(key.dataset.pitch));
    expect(labelled()).toEqual([60, 64, 67, 72]);
    expect(screen.querySelector('[data-pitch="62"]')!.getAttribute("aria-label")).toBe("re, D4");
    model.updateSettings({ dimUnusedKeys: false });
    expect(labelled()).toHaveLength(13);
  });

  it("offers the Notes picker during a question only in free practice", () => {
    expect(setup(true, "free").screen.querySelector(".question-header [data-role=noteSet]")).not.toBeNull();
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

describe("practice-screen on the path", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  const levels = scaleDegrees.lessons;
  const text = (element: Element | null | undefined) => element?.textContent ?? "";
  const checks = (screen: HTMLElement) => [...screen.querySelectorAll(".check-list .check")];
  const checkTexts = (screen: HTMLElement) => checks(screen).map(text);
  const rowNames = (screen: HTMLElement) =>
    [...screen.querySelectorAll(".exercise-trigger")].map((row) => row.getAttribute("aria-label"));
  const rowExplanation = (screen: HTMLElement) => screen.querySelector(".exercise-row .explanation")!;
  const passBar = (screen: HTMLElement) => screen.querySelector(".to-pass [role=progressbar]");
  const pathSetup = (started = false) => setup(started, "path");

  function passLevel(model: FakeModel, index: number) {
    for (const session of passingSessions(levels[index])) model.recordSession(session);
  }

  describe("the mode switch", () => {
    const modeButton = (screen: HTMLElement, title: string) => button(screen, title);

    it("starts on Path, showing the level instead of the Notes picker", () => {
      const screen = mount(document.createElement("practice-screen") as PracticeScreen);
      screen.model = new FakeModel();
      screen.session = new FakeSession();
      expect(modeButton(screen, "Path").getAttribute("aria-pressed")).toBe("true");
      expect(modeButton(screen, "Free practice").getAttribute("aria-pressed")).toBe("false");
      expect(screen.querySelector(".level-card")).not.toBeNull();
      expect(screen.querySelector("[data-role=noteSet]")).toBeNull();
      expect(screen.querySelector("[data-role=practiceKey]")).not.toBeNull();
      expect(screen.querySelector("[data-role=questionCount]")).not.toBeNull();
    });

    it("switches to free practice and back through the model", () => {
      const { model, screen } = pathSetup();
      modeButton(screen, "Free practice").click();
      expect(model.practiceMode).toBe("free");
      expect(screen.querySelector(".level-card")).toBeNull();
      expect(screen.querySelector("[data-role=noteSet]")).not.toBeNull();
      expect(screen.querySelector("[data-action=show-levels]")).toBeNull();
      modeButton(screen, "Path").click();
      expect(model.practiceMode).toBe("path");
      expect(document.activeElement).toBe(modeButton(screen, "Path"));
    });

    it("is a labelled group of toggle buttons", () => {
      const { screen } = pathSetup();
      expect(screen.querySelector(".mode-switch")!.getAttribute("role")).toBe("group");
      expect(screen.querySelector(".mode-switch")!.getAttribute("aria-label")).toBe("Practice mode");
    });
  });

  describe("the lesson card", () => {
    it("shows the lesson, its objective, its notes with the new ones tagged, and the course below the exercises", () => {
      const { model, screen } = pathSetup();
      model.selectLesson(levels[2].id);
      expect(text(screen.querySelector(".level-position"))).toBe("Lesson 3 · Upper do");
      expect(text(screen.querySelector(".lesson-objective"))).toBe("Hear the octave: do below and do above");
      const chips = [...screen.querySelectorAll(".note-chip")];
      expect(chips.map(text)).toEqual(["Do", "Mi", "Sol", "Do′Upper do New"]);
      expect(chips.map((chip) => chip.classList.contains("new"))).toEqual([false, false, false, true]);
      expect(text(screen.querySelector(".lesson-exercises + .level-path"))).toBe("Scale degrees: major keys · All lessons ›");
    });

    it("tags no note New for a lesson without new notes", () => {
      const { model, screen } = pathSetup();
      model.selectLesson(levels[11].id);
      expect(text(screen.querySelector(".level-position"))).toBe("Lesson 12 · All twelve");
      expect(screen.querySelector(".new-tag")).toBeNull();
    });

    it("explains the one musical word in an objective", () => {
      const { screen } = pathSetup();
      const info = named(screen, "What is a cadence?")!;
      expect(info.closest(".lesson-objective")).not.toBeNull();
      expect(text(info.nextElementSibling)).toBe("CadenceA few chords played before the note that set the key, so do sounds like home.");
    });

    it("has no ⓘ after an objective without musical words", () => {
      const { model, screen } = pathSetup();
      model.selectLesson(levels[2].id);
      expect(screen.querySelector(".lesson-objective explain-this")).toBeNull();
    });

    it("names a drone exercise as such and explains the drone", () => {
      const { model, screen } = pathSetup();
      model.selectLesson(levels[12].id);
      expect(text(screen.querySelector(".exercise-name"))).toBe("1 note · drone");
      expect(text(rowExplanation(screen))).toContain("Do and sol held under the question");
    });

    it("says what passing a one-exercise lesson takes, with an empty bar", () => {
      const { screen } = pathSetup();
      expect(text(named(screen, "How to pass this lesson")!.nextElementSibling)).toBe("To pass this lesson, master “1 note”.");
      expect(passBar(screen)!.getAttribute("aria-label")).toBe("Progress to passing");
      expect(passBar(screen)!.getAttribute("aria-valuenow")).toBe("0");
      expect(passBar(screen)!.getAttribute("aria-valuetext")).toBe("0% of the way");
    });

    it("explains the mastery checks with nothing practised yet", () => {
      const { screen } = pathSetup();
      expect(rowNames(screen)).toEqual(["1 note, not started"]);
      expect(checkTexts(screen)).toEqual([
        "Answer 30 questions: 0 so far",
        "Get 85% of notes right: none yet",
        "Get each note of the scale 80% right: no answers yet",
        "Practise on 2 days: 0 so far",
      ]);
      expect(screen.querySelector(".ring-arc")).toBeNull();
    });

    it("shows where each check stands, marking those met, and fills the ring and bar", () => {
      const { model, screen } = pathSetup();
      model.recordSession(lessonSessionRecord("a", levels[0], "2026-12-18T09:00:00.000Z", 20, 0));
      model.recordSession(lessonSessionRecord("b", levels[0], "2026-12-19T09:00:00.000Z", 20, 5));
      expect(checkTexts(screen)).toEqual([
        "Answer 30 questions: 30 so far ✓, met",
        "Get 85% of notes right: 83% so far",
        "Get each note of the scale 80% right: do is lowest, at 80% ✓, met",
        "Practise on 2 days: 2 so far ✓, met",
      ]);
      expect(rowNames(screen)).toEqual(["1 note, 95% mastered"]);
      expect(screen.querySelector(".ring-arc")).not.toBeNull();
      expect(passBar(screen)!.getAttribute("aria-valuenow")).toBe("95");
    });

    it("names the weakest degree by number with number labels", () => {
      const { model, screen } = pathSetup();
      model.recordSession(lessonSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z", 4, 0));
      model.updateSettings({ labelStyles: ["number"] });
      expect(checkTexts(screen)[2]).toContain("1 is lowest, at 100%");
    });

    it("says a passed lesson is passed, with its exercise mastered, instead of a bar and checks", () => {
      const { model, screen } = pathSetup();
      passLevel(model, 0);
      model.selectLesson(levels[0].id);
      expect(text(screen.querySelector(".to-pass"))).toBe("✓ Passed");
      expect(passBar(screen)).toBeNull();
      expect(named(screen, "How to pass this lesson")).toBeNull();
      expect(rowNames(screen)).toEqual(["1 note, mastered"]);
      expect(text(rowExplanation(screen))).toBe("1 noteMastered.");
      expect(checks(screen)).toHaveLength(0);
    });
  });

  describe("the level list", () => {
    function openList() {
      const context = pathSetup();
      passLevel(context.model, 0);
      button(context.screen, "All lessons ›").click();
      return context;
    }
    const rows = (screen: HTMLElement) => [...screen.querySelectorAll<HTMLButtonElement>(".level-row")];

    it("lists every lesson in order with its notes, under its unit's heading", () => {
      const { screen } = openList();
      expect(rows(screen)).toHaveLength(13);
      expect(rows(screen).map((row) => text(row.querySelector(".level-row-title")))).toEqual(
        levels.map(({ title }, index) => `Lesson ${index + 1} · ${title}`),
      );
      expect([...screen.querySelectorAll(".unit-title")].map(text)).toEqual(scaleDegrees.units.map(({ title }) => title));
      expect(screen.querySelectorAll("ol.group")[1].querySelectorAll(".level-row")).toHaveLength(2);
      expect(text(rows(screen)[1].querySelector(".level-row-notes"))).toBe("Do Mi Sol");
      expect(screen.querySelector(".level-card")).toBeNull();
    });

    it("describes the only course, with nothing to switch", () => {
      const { screen } = openList();
      expect(text(screen.querySelector(".course-description"))).toBe(scaleDegrees.description);
      expect(screen.querySelector("[role=radiogroup]")).toBeNull();
    });

    it("offers a switch between several courses, describing only the current one", () => {
      const { model, screen } = setup(false, "path", [scaleDegrees, otherCourse]);
      button(screen, "All lessons ›").click();
      const options = () => [...screen.querySelectorAll<HTMLButtonElement>("[role=radiogroup] [role=radio]")];
      expect(options().map(text)).toEqual(["Scale degrees: major keys", "Other"]);
      expect(options().map((option) => option.getAttribute("aria-checked"))).toEqual(["true", "false"]);
      options()[1].click();
      expect(model.course).toBe(otherCourse);
      expect(options().map((option) => option.getAttribute("aria-checked"))).toEqual(["false", "true"]);
      expect(document.activeElement).toBe(options()[1]);
      expect(rows(screen)).toHaveLength(2);
      expect([...screen.querySelectorAll(".course-description")].map(text)).toEqual(["Another course"]);
    });

    it("marks passed and suggested lessons, with one word at most on each row", () => {
      const { screen } = openList();
      const marks = rows(screen).map((row) => text(row.querySelector(".level-status")));
      expect(marks.slice(0, 3)).toEqual(["", "Suggested", ""]);
      expect(rows(screen).map((row) => text(row.querySelector(".level-symbol"))).slice(0, 3)).toEqual(["✓Passed", "→", "○"]);
      expect(rows(screen)[1].getAttribute("aria-current")).toBe("true");
      expect(rows(screen).filter((row) => row.hasAttribute("aria-current"))).toHaveLength(1);
    });

    it("says Selected on a chosen lesson that isn't the suggested one", () => {
      const { screen } = openList();
      rows(screen)[2].click();
      button(screen, "All lessons ›").click();
      expect(rows(screen).map((row) => text(row.querySelector(".level-status"))).slice(0, 3)).toEqual(["", "Suggested", "Selected"]);
    });

    it("selects any level and returns to the start card", () => {
      const { model, screen } = openList();
      rows(screen)[8].click();
      expect(model.selectedLesson).toBe(levels[8]);
      expect(text(screen.querySelector(".level-position"))).toBe("Lesson 9 · Me, Le");
      expect(document.activeElement).toBe(button(screen, "Start"));
    });

    it("goes back to the start card without changing the selection", () => {
      const { model, screen } = openList();
      expect(document.activeElement).toBe(button(screen, "‹ Practice"));
      button(screen, "‹ Practice").click();
      expect(model.selectedLesson).toBe(levels[1]);
      expect(screen.querySelector(".level-card")).not.toBeNull();
      expect(document.activeElement).toBe(button(screen, "All lessons ›"));
    });
  });

  describe("during a question", () => {
    it("shows the lesson's title instead of the Notes picker, and End", () => {
      const { session, screen } = pathSetup(true);
      session.lesson = levels[5];
      session.next();
      expect(text(screen.querySelector(".header-level"))).toBe("Lesson 6 · Fa");
      expect(screen.querySelector("[data-role=noteSet]")).toBeNull();
      expect(button(screen, "End")).toBeDefined();
    });

    it("dims the keys outside the level's notes", () => {
      const { model, session, screen } = pathSetup(true);
      model.updateSettings({ noteSetID: "chromatic" });
      session.lesson = levels[0];
      session.next();
      const lit = [...screen.querySelectorAll<HTMLElement>(".piano-key:not(.dimmed)")].map((key) => Number(key.dataset.pitch));
      expect(lit).toEqual([60, 67, 72]);
    });
  });

  describe("the end of the session", () => {
    function finish(lesson: Lesson | undefined, answered = 10, passed: Lesson[] = [], prepare = (_: FakeModel) => {}) {
      const context = pathSetup(true);
      prepare(context.model);
      context.session.lesson = lesson;
      for (let index = 0; index < answered; index++) {
        context.session.answeredPitch = undefined;
        context.session.answer(64);
      }
      context.session.passedLessons = passed;
      context.session.end();
      return context;
    }

    it("says the level passed and offers the next suggested level", async () => {
      const { model, session, screen } = finish(levels[5], 10, levels.slice(0, 6), (model) => passLevel(model, 5));
      expect(text(screen.querySelector(".level-result"))).toBe("✓ Lesson 6 · Fa passed");
      expect(text(screen.querySelector(".earlier-passed"))).toBe("Also marked passed: Lessons 1–5");
      expect(text(screen.querySelector(".next-level"))).toBe("Next: Lesson 7 · Ti");
      expect(screen.querySelector(".unlock-rows")).toBeNull();
      expect(screen.querySelector("[data-action=restart]")).toBeNull();
      button(screen, "Start Lesson 7").click();
      await Promise.resolve();
      await Promise.resolve();
      expect(model.selectedLesson).toBe(levels[6]);
      expect(session.resetCalls).toBe(1);
      expect(session.startCalls).toBe(1);
    });

    it("lists earlier levels marked passed as ranges, and names a single one", () => {
      const several = finish(levels[5], 10, [levels[0], levels[2], levels[3], levels[5]]).screen;
      expect(text(several.querySelector(".earlier-passed"))).toBe("Also marked passed: Lessons 1, 3–4");
      const one = finish(levels[1], 10, [levels[0], levels[1]]).screen;
      expect(text(one.querySelector(".earlier-passed"))).toBe("Also marked passed: Lesson 1");
      const none = finish(levels[1], 10, [levels[1]]).screen;
      expect(none.querySelector(".earlier-passed")).toBeNull();
    });

    it("says every level is passed after the last one", () => {
      const everyLevel = { scaleDegrees: { passedLessonIDs: levels.map(({ id }) => id), masteredExercises: {} } };
      const { screen } = finish(levels[12], 10, [levels[12]], (model) => {
        const storage = new FakeStorage();
        storage.setItem("earTrainer.courseProgress", JSON.stringify(everyLevel));
        model.practicePath = new PracticePath(storage, model.sessionHistory, fixedUtcOffset(0));
      });
      expect(text(screen.querySelector(".next-level"))).toBe("Every lesson passed");
      expect(button(screen, "Practice Again")).toBeDefined();
    });

    it("shows what passing still takes when the level isn't passed", () => {
      const { screen } = finish(levels[0]);
      expect(screen.querySelector(".level-result")).toBeNull();
      expect(text(screen.querySelector(".unlock-heading"))).toBe("To pass Lesson 1");
      expect(screen.querySelectorAll(".unlock-rows .row")).toHaveLength(4);
      expect(button(screen, "Practice Again")).toBeDefined();
    });

    it("keeps the comparison with recent sessions", () => {
      const context = pathSetup(true);
      const record = lessonSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z");
      context.model.recordSession(record);
      context.session.lesson = levels[0];
      context.session.sessionRecord = record;
      context.session.end();
      expect(text(context.screen.querySelector(".comparison"))).toBe("Your first Lesson 1 · Do, Sol session with a cadence");
    });

    it("says which levels a free practice session passed", () => {
      const { screen } = finish(undefined, 10, [levels[1]]);
      expect(text(screen.querySelector(".level-result"))).toBe("✓ Lesson 2 · Mi passed");
      expect(screen.querySelector(".unlock-rows")).toBeNull();
      expect(button(screen, "Practice Again")).toBeDefined();
    });
  });

  describe("melody", () => {
    const melodyItem = { id: "melody", key: 0, given: [], expected: [{ degree: 0, octave: 0 }, { degree: 4, octave: 0 }, { degree: 7, octave: 0 }] } as const;

    function melodySetup() {
      const context = setup();
      context.session.instruction = "Play the 3 notes";
      context.session.item = { ...melodyItem, given: [], expected: [...melodyItem.expected] };
      context.session.answerSlots = [undefined, undefined, undefined];
      context.screen.session = context.session;
      return context;
    }

    const slots = (screen: HTMLElement) => [...screen.querySelectorAll(".slot")];

    it("offers Notes per question on the free practice start card, with no Start on do row or Exercise menu", () => {
      const { model, screen } = setup(false);
      const count = () => screen.querySelector<HTMLSelectElement>("[data-role=notesPerQuestion]")!;
      // The selected option's attribute: happy-dom's select value can lag behind re-rendered markup.
      const selected = () => count().querySelector<HTMLOptionElement>("option[selected]")!.value;
      expect(selected()).toBe("1");
      expect([...count().querySelectorAll("option")].map((option) => option.textContent)).toEqual(["1", "2", "3", "4", "5", "6"]);
      expect(text(count().closest("label"))).toContain("Notes per question");
      expect(screen.querySelector("[data-role=startOnDo]")).toBeNull();
      expect(screen.querySelector("[data-role=exerciseType]")).toBeNull();
      model.settings = { ...model.settings, notesPerQuestion: 3 };
      model.updateSettings({});
      expect(selected()).toBe("3");
      expect(screen.querySelector("[data-role=startOnDo]")).toBeNull();
      expect(text(screen)).not.toContain("Start on do");
    });

    it("offers Missing notes from 2 notes per question: All, or fewer than the notes", () => {
      const { model, screen } = setup(false);
      expect(screen.querySelector("[data-role=missingNotes]")).toBeNull();
      model.settings = { ...model.settings, notesPerQuestion: 4 };
      model.updateSettings({});
      const select = () => screen.querySelector<HTMLSelectElement>("[data-role=missingNotes]")!;
      expect(text(select().closest("label"))).toContain("Missing notes");
      expect([...select().querySelectorAll("option")].map((option) => option.textContent)).toEqual(["All", "1", "2", "3"]);
      expect(select().querySelector<HTMLOptionElement>("option[selected]")!.value).toBe("all");
      select().value = "2";
      select().dispatchEvent(new Event("change", { bubbles: true }));
      select().value = "all";
      select().dispatchEvent(new Event("change", { bubbles: true }));
      expect(model.updates.filter((update) => "missingNotes" in update)).toEqual([{ missingNotes: 2 }, { missingNotes: null }]);
      model.settings = { ...model.settings, notesPerQuestion: 2, missingNotes: 3 };
      model.updateSettings({});
      expect(select().querySelector<HTMLOptionElement>("option[selected]")!.value).toBe("all");
    });

    it("keeps Notes per question off the path", () => {
      const { screen } = setup(false, "path");
      expect(screen.querySelector("[data-role=notesPerQuestion]")).toBeNull();
    });

    it("offers the key context on the free practice start card: cadence, drone or random", () => {
      const { model, screen } = setup(false);
      const select = () => screen.querySelector<HTMLSelectElement>("[data-role=context]")!;
      expect(text(select().closest("label"))).toContain("Key context");
      expect([...select().querySelectorAll("option")].map((option) => [option.value, option.textContent])).toEqual([
        ["cadence", "Cadence"],
        ["drone", "Drone"],
        ["random", "Random"],
      ]);
      expect(select().querySelector<HTMLOptionElement>("option[selected]")!.value).toBe("cadence");
      select().value = "random";
      select().dispatchEvent(new Event("change", { bubbles: true }));
      expect(model.updates).toEqual([{ context: "random" }]);
    });

    it("keeps the key context off the path, where lessons choose it", () => {
      const { screen } = setup(false, "path");
      expect(screen.querySelector("[data-role=context]")).toBeNull();
    });

    it("updates the notes per question from the start card", () => {
      const { model, screen } = setup(false);
      const count = screen.querySelector<HTMLSelectElement>("[data-role=notesPerQuestion]")!;
      count.value = "5";
      count.dispatchEvent(new Event("change", { bubbles: true }));
      model.settings = { ...model.settings, notesPerQuestion: 5 };
      model.updateSettings({});
      expect(model.updates).toEqual([{ notesPerQuestion: 5 }, {}]);
    });

    it("shows the prompt and empty slots, with no Delete button", () => {
      const { screen } = melodySetup();
      expect(screen.querySelector(".feedback")!.textContent).toBe("Play the notes in order");
      expect(slots(screen)).toHaveLength(3);
      expect(slots(screen).every((slot) => slot.classList.contains("empty"))).toBe(true);
      expect(screen.querySelector("[aria-label='Delete last note']")).toBeNull();
      expect(named(screen, "Replay the melody")!.textContent).toBe("Replay");
      expect(screen.querySelector("[role=progressbar]")).not.toBeNull();
      expect(screen.querySelector("[data-action=next]")).toBeNull();
    });

    it("shows a filled slot as its syllable alone, whatever the label styles", () => {
      const { model, session, screen } = melodySetup();
      session.answerSlots = [4, undefined, undefined];
      session.changed();
      expect(slots(screen)[0].textContent).toBe("mi");
      model.updateSettings({ labelStyles: ["solfege", "number", "noteName"] });
      expect(slots(screen)[0].textContent).toBe("mi");
      model.updateSettings({ labelStyles: ["number"] });
      expect(slots(screen)[0].textContent).toBe("mi");
    });

    it("marks each note right or wrong after the answer, naming the right note", () => {
      const { session, screen } = melodySetup();
      session.answerSlots = [0, 5, 7];
      session.noteResults = [
        { expected: 0, answered: 0, correct: true },
        { expected: 4, answered: 5, correct: false },
        { expected: 7, answered: 7, correct: true },
      ];
      session.changed();
      expect(slots(screen).map((slot) => slot.className)).toEqual(["slot correct", "slot wrong", "slot correct"]);
      expect(slots(screen)[1].textContent).toBe("fa✗mi");
      expect(slots(screen)[1].getAttribute("aria-label")).toBe("Note 2: fa, wrong, the note was mi");
      expect(screen.querySelector(".verdict strong")!.textContent).toBe("2 of 3 right");
      expect(screen.querySelector(".verdict")!.textContent).toContain("The melody was do, mi, sol");
      expect(screen.querySelector(".feedback")!.classList.contains("wrong")).toBe(true);
      expect(screen.querySelector(".feedback .icon")!.textContent).toBe("✗");
      expect(screen.querySelector(".feedback")!.getAttribute("role")).toBe("status");
      expect(screen.querySelector("[data-action=next]")).not.toBeNull();
    });

    it("says Not quite when no note is right", () => {
      const { session, screen } = melodySetup();
      session.answerSlots = [5, 5, 5];
      session.noteResults = [0, 4, 7].map((degree) => ({ expected: degree as 0, answered: 5 as const, correct: false }));
      session.changed();
      expect(screen.querySelector(".verdict strong")!.textContent).toBe("Not quite");
    });

    it("says Correct when every note is right", () => {
      const { session, screen } = melodySetup();
      session.answerSlots = [0, 4, 7];
      session.noteResults = [0, 4, 7].map((degree) => ({ expected: degree as 0, answered: degree as 0, correct: true }));
      session.changed();
      expect(screen.querySelector(".verdict")!.textContent).toContain("Correct");
    });

    it("replays the melody with the Replay button", () => {
      const { session, screen } = melodySetup();
      named(screen, "Replay the melody")!.click();
      expect(session.replayNoteCalls).toBe(1);
    });

    it("has no answer slots or Delete button for a one-note question, which one key answers", () => {
      const { screen } = setup();
      expect(screen.querySelector(".answer-slots")).toBeNull();
      expect(screen.querySelector("[aria-label='Delete last note']")).toBeNull();
      expect(named(screen, "Replay the note")!.textContent).toBe("Replay");
      expect(screen.querySelector(".feedback")!.textContent).toBe("Which note was it?");
    });
  });
});

describe("practice-screen on Scale degrees", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  const lessons = scaleDegrees.lessons;
  const text = (element: Element | null | undefined) => element?.textContent ?? "";
  const exerciseRows = (screen: HTMLElement) => [...screen.querySelectorAll(".exercise-row")];
  const badges = (screen: HTMLElement) => exerciseRows(screen).map((row) => text(row.querySelector(".stretch-tag")));
  const rowNames = (screen: HTMLElement) =>
    [...screen.querySelectorAll(".exercise-trigger")].map((row) => row.getAttribute("aria-label"));

  function lessonCard(index: number) {
    const context = setup(false, "path");
    context.model.selectLesson(lessons[index].id);
    return context;
  }

  /** Passing the chosen lesson moves the selection on, so it is selected again. */
  function masterCore(model: FakeModel, index: number) {
    for (const session of passingSessions(lessons[index])) model.recordSession(session);
    model.selectLesson(lessons[index].id);
  }

  it("names exercises by length, over a drone, and filling in, with Harder on those above the easiest", () => {
    const { screen } = lessonCard(1);
    expect(exerciseRows(screen).map((row) => text(row.querySelector(".exercise-name")))).toEqual([
      "1 note",
      "1 note · drone",
      "Fill in 1 of 3",
      "3 notes",
    ]);
    expect(badges(screen)).toEqual(["", "Harder", "Harder", "Harder"]);
    expect(rowNames(screen)[1]).toBe("1 note · drone, harder, not started");
    expect(text(exerciseRows(screen)[1].querySelector(".explanation"))).toContain("Harder than your current exercise.");
  });

  it("drops Harder from the next exercises once the easier one is mastered", () => {
    const { model, screen } = lessonCard(1);
    masterCore(model, 1);
    expect(badges(screen)).toEqual(["", "", "", "Harder"]);
    expect(rowNames(screen)[0]).toBe("1 note, mastered");
  });

  it("badges a mastered exercise that needs review", () => {
    const { model, screen } = lessonCard(1);
    masterCore(model, 1);
    model.recordSession(lessonSessionRecord("weak", lessons[1], "2026-12-20T09:00:00.000Z", 20, 20));
    expect(badges(screen)[0]).toBe("Needs review");
    expect(rowNames(screen)[0]).toBe("1 note, needs review");
    expect(text(exerciseRows(screen)[0].querySelector(".explanation"))).toContain("Practise it again.");
  });

  it("asks only for the core exercise when it covers the lesson's points", () => {
    const { screen } = lessonCard(4);
    expect(text(named(screen, "How to pass this lesson")!.nextElementSibling)).toBe("To pass this lesson, master “1 note”.");
  });

  it("explains the words of each lesson's objective", () => {
    const { model, screen } = lessonCard(0);
    model.selectLesson(lessons[1].id);
    expect(named(screen, "What is the tonic triad?")).not.toBeNull();
    model.selectLesson(lessons[4].id);
    expect(named(screen, "What is the pentatonic?")).not.toBeNull();
  });

  describe("during a question", () => {
    function questionSetup(isStretch: boolean, length: 1 | 2 = 2) {
      const context = setup(true, "path");
      context.session.lesson = lessons[0];
      context.session.isStretch = isStretch;
      context.session.instruction = length === 2 ? "Play the 2 notes" : "Play the note";
      if (length === 2) {
        context.session.item = { id: "m", key: 0, given: [], expected: [{ degree: 0, octave: 0 }, { degree: 7, octave: 0 }] };
        context.session.answerSlots = [undefined, undefined];
      }
      context.session.changed();
      return context;
    }

    it("shows the exercise's instruction and a Stretch tag on stretch items", () => {
      const { screen } = questionSetup(true);
      expect(text(screen.querySelector(".exercise-instruction"))).toBe("Play the 2 notes");
      expect(text(screen.querySelector(".stretch-tag"))).toBe("Stretch");
      expect(text(screen.querySelector(".exercise-line"))).toContain("harder than your current exercise");
      expect(text(screen.querySelector(".feedback"))).toBe("Play the notes in order");
    });

    it("shows no Stretch tag on other items", () => {
      const { screen } = questionSetup(false, 1);
      expect(text(screen.querySelector(".exercise-instruction"))).toBe("Play the note");
      expect(screen.querySelector(".stretch-tag")).toBeNull();
      expect(text(screen.querySelector(".feedback"))).toBe("Which note was it?");
    });

    it("shows no instruction line in free practice", () => {
      const { screen } = setup(true);
      expect(screen.querySelector(".exercise-line")).toBeNull();
    });

    function fillInSetup() {
      const context = setup(true, "path");
      context.session.lesson = lessons[1];
      context.session.instruction = "Fill in the missing note";
      const melody = [{ degree: 0 as const, octave: 0 }, { degree: 4 as const, octave: 0 }, { degree: 7 as const, octave: 0 }];
      context.session.item = { id: "f", key: 0, given: [melody[0], melody[2]], expected: [melody[1]], melody, blanks: [1] };
      context.session.answerSlots = [undefined];
      context.session.changed();
      return context;
    }

    it("shows a melody with notes filled in: given notes named, as muted buttons that play them, the gap empty", () => {
      const { model, screen, session } = fillInSetup();
      model.updateSettings({ labelStyles: ["solfege", "number", "noteName"] });
      const slots = [...screen.querySelectorAll(".answer-slots .slot")];
      expect(slots.map((slot) => slot.className)).toEqual(["slot given", "slot empty", "slot given"]);
      expect(slots[0].querySelector("button")!.getAttribute("aria-label")).toBe("Note 1: do, given, play it");
      expect(slots.map(text)).toEqual(["do", "", "sol"]);
      expect(slots[1].getAttribute("aria-label")).toBe("Note 2: empty");
      expect(text(screen.querySelector(".feedback"))).toBe("Play the melody, filling in the gap");
      slots[2].querySelector("button")!.click();
      expect(session.playSlotCalls).toEqual([2]);
    });

    it("marks the note to play next, with the given notes already played looking played", () => {
      const { screen, session } = fillInSetup();
      const slots = () => [...screen.querySelectorAll(".answer-slots .slot")];
      session.waitingSlot = 0;
      session.changed();
      expect(slots().map((slot) => slot.className)).toEqual(["slot given waiting", "slot empty", "slot given"]);
      expect(slots()[0].querySelector("button")!.getAttribute("aria-label")).toBe("Note 1: do, given, your turn");
      session.waitingSlot = 1;
      session.changed();
      expect(slots().map((slot) => slot.className)).toEqual(["slot given played", "slot empty waiting", "slot given"]);
      expect(slots()[0].querySelector("button")!.getAttribute("aria-label")).toBe("Note 1: do, given, play it");
      expect(slots()[1].getAttribute("aria-label")).toBe("Note 2: empty, your turn");
    });

    it("marks no note to play next while the melody is sounding, only the slot sounding", () => {
      const { screen, session } = fillInSetup();
      session.waitingSlot = 1;
      session.playingSlot = 0;
      session.isMelodyPlaying = true;
      session.changed();
      const slots = [...screen.querySelectorAll(".answer-slots .slot")];
      expect(slots.map((slot) => slot.className)).toEqual(["slot given played playing", "slot empty", "slot given"]);
      expect(slots[1].getAttribute("aria-label")).toBe("Note 2: empty");
    });

    it("asks to fill in the gaps when more than one note is missing", () => {
      const { screen, session } = fillInSetup();
      const melody = session.item.melody!;
      session.item = { id: "f", key: 0, given: [melody[1]], expected: [melody[0], melody[2]], melody, blanks: [0, 2] };
      session.answerSlots = [undefined, undefined];
      session.changed();
      expect(text(screen.querySelector(".feedback"))).toBe("Play the melody, filling in the gaps");
    });

    it("keeps the given notes named once the item is answered", () => {
      const { screen, session } = fillInSetup();
      session.answerSlots = [4];
      session.noteResults = [{ expected: 4, answered: 4, correct: true }];
      session.changed();
      const slots = [...screen.querySelectorAll(".answer-slots .slot")];
      expect(text(slots[0])).toBe("do");
      expect(slots[0].querySelector("button")!.getAttribute("aria-label")).toBe("Note 1: do, given");
      expect(slots[1].classList.contains("correct")).toBe(true);
      expect(text(screen.querySelector(".verdict span"))).toBe("The melody was do, mi, sol");
    });

    it("counts only the missing notes in a partly right answer", () => {
      const { screen, session } = fillInSetup();
      const melody = session.item.melody!;
      session.item = { id: "f", key: 0, given: [melody[1]], expected: [melody[0], melody[2]], melody, blanks: [0, 2] };
      session.answerSlots = [0, 5];
      session.noteResults = [
        { expected: 0, answered: 0, correct: true },
        { expected: 7, answered: 5, correct: false },
      ];
      session.changed();
      expect(text(screen.querySelector(".verdict strong"))).toBe("1 of 2 right");
    });

    it("says Not quite when the one missing note is wrong", () => {
      const { screen, session } = fillInSetup();
      session.answerSlots = [5];
      session.noteResults = [{ expected: 4, answered: 5, correct: false }];
      session.changed();
      expect(text(screen.querySelector(".verdict strong"))).toBe("Not quite");
    });

    it("introduces filling in the first time it comes up, until Got it", () => {
      const { model, screen } = fillInSetup();
      model.introducedTypes = ["dictation"];
      model.updateSettings({});
      expect(text(screen.querySelector(".type-intro p"))).toContain("play the whole melody");
      button(screen, "Got it").click();
      expect(model.isExerciseTypeIntroduced("fillIn")).toBe(true);
    });

    it("introduces the exercise the first time, whatever its length, until Got it", () => {
      const { model, screen } = questionSetup(true, 1);
      model.introducedTypes = [];
      model.updateSettings({});
      expect(text(screen.querySelector(".type-intro p"))).toBe("You'll hear the key, then a note or a short melody. Play what you heard.");
      button(screen, "Got it").click();
      expect(model.isExerciseTypeIntroduced("dictation")).toBe(true);
      expect(screen.querySelector(".type-intro")).toBeNull();
    });
  });

  it("lists the exercises a session mastered at its end", () => {
    const { session, screen } = setup(true, "path");
    session.lesson = lessons[0];
    session.answer(64);
    session.passedLessons = [lessons[0]];
    session.masteredExercises = [lessons[0].exercises[0], lessons[2].exercises[4]];
    session.end();
    expect(text(screen.querySelector(".level-result"))).toBe("✓ Lesson 1 · Do, Sol passed");
    expect([...screen.querySelectorAll(".mastered-exercises li")].map(text)).toEqual(["1 note", "4 notes (Lesson 3)"]);
  });
});
