import { beforeEach, describe, expect, it } from "vitest";
import "../../src/ui";
import type { PracticeScreen } from "../../src/ui/practiceScreen";
import { ScaleDegree, majorKeysPath, makeNoteSet } from "../../src/core";
import type { NoteSetEditor } from "../../src/ui/noteSetEditor";
import type { Level, SessionRecord } from "../../src/core";
import { FakeStorage, levelSessionRecord, passingSessions, sampleSessionRecord } from "../app/fakes";
import { PracticePath } from "../../src/app/practicePath";
import type { PracticeMode } from "../../src/app/storage";
import { FakeModel, FakeSession, mount, press } from "./fakes";

function setup(started = true, mode: PracticeMode = "free") {
  const model = new FakeModel();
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

  it("replays through the buttons", () => {
    const { session, screen } = setup();
    button(screen, "Replay Note").click();
    button(screen, "Replay Key").click();
    expect(session.replayNoteCalls).toBe(1);
    expect(session.replayContextCalls).toBe(1);
  });

  it("offers Replay Arpeggio only when the arpeggio option is on", () => {
    const { model, session, screen } = setup();
    model.updateSettings({ playKeyArpeggio: false });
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

describe("practice-screen on the path", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  const levels = majorKeysPath.levels;
  const text = (element: Element | null | undefined) => element?.textContent ?? "";
  const rowTexts = (screen: HTMLElement) => [...screen.querySelectorAll(".unlock-rows .row")].map(text);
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

  describe("the level card", () => {
    it("shows the path, the level's place and its notes with the new ones marked, without repeating them as a name", () => {
      const { model, screen } = pathSetup();
      model.selectLevel(levels[2].id);
      expect(text(screen.querySelector(".level-path"))).toBe("Major keys");
      expect(text(screen.querySelector(".level-position"))).toBe("Level 3 of 13");
      expect(screen.querySelector(".level-card")!.textContent).not.toContain("Upper do Do");
      expect(screen.querySelector(".level-context")).toBeNull();
      const chips = [...screen.querySelectorAll(".note-chip")];
      expect(chips.map(text)).toEqual(["Do", "Mi", "Sol", "Do′Upper do•, new"]);
      expect(chips.map((chip) => chip.classList.contains("new"))).toEqual([false, false, false, true]);
    });

    it("leaves out the legend for a level without new notes", () => {
      const { model, screen } = pathSetup();
      model.selectLevel(levels[11].id);
      expect(text(screen.querySelector(".level-position"))).toBe("Level 12 of 13");
      expect(screen.querySelector(".chip-legend")).toBeNull();
      expect(screen.querySelector(".note-chip.new")).toBeNull();
    });

    it("says when a level uses a drone", () => {
      const { model, screen } = pathSetup();
      model.selectLevel(levels[12].id);
      expect(text(screen.querySelector(".level-context"))).toBe("Over a drone instead of a cadence");
    });

    it("shows the unlock rows with nothing practised yet", () => {
      const { screen } = pathSetup();
      expect(text(screen.querySelector(".unlock-heading"))).toBe("To pass Level 1");
      expect(rowTexts(screen)).toEqual([
        "Last 3 sessions—not yet—not yet—not yet (80% each)",
        "Overall—none yet (90% needed)",
        "Weakest degreedo —none yet (80% needed)",
        "Days0 of 2",
      ]);
    });

    it("shows each session's score, the overall, the weakest degree and the days, marking the rows met", () => {
      const { model, screen } = pathSetup();
      model.recordSession(levelSessionRecord("a", levels[0], "2026-12-18T09:00:00.000Z", 20, 0));
      model.recordSession(levelSessionRecord("b", levels[0], "2026-12-19T09:00:00.000Z", 20, 3));
      expect(rowTexts(screen)).toEqual([
        "Last 3 sessions100%85%—not yet (80% each)",
        "Overall92% (90% needed) ✓, met",
        "Weakest degreedo 90% (80% needed) ✓, met",
        "Days2 of 2 ✓, met",
      ]);
    });

    it("rounds percentages down, so a row isn't shown as reaching what it doesn't meet", () => {
      const { model, screen } = pathSetup();
      model.recordSession(levelSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z", 30, 3));
      model.recordSession(levelSessionRecord("b", levels[0], "2026-12-19T10:00:00.000Z", 30, 4));
      expect(rowTexts(screen)[1]).toBe("Overall88% (90% needed)");
    });

    it("names the weakest degree by number with number labels", () => {
      const { model, screen } = pathSetup();
      model.updateSettings({ labelStyles: ["number"] });
      expect(rowTexts(screen)[2]).toBe("Weakest degree1 —none yet (80% needed)");
    });

    it("says a passed level is passed instead of showing the rows", () => {
      const { model, screen } = pathSetup();
      passLevel(model, 0);
      model.selectLevel(levels[0].id);
      expect(text(screen.querySelector(".level-passed"))).toBe("✓ Passed");
      expect(screen.querySelector(".unlock-rows")).toBeNull();
    });
  });

  describe("the level list", () => {
    function openList() {
      const context = pathSetup();
      passLevel(context.model, 0);
      button(context.screen, "All levels ›").click();
      return context;
    }
    const rows = (screen: HTMLElement) => [...screen.querySelectorAll<HTMLButtonElement>(".level-row")];

    it("lists every level in order with its notes", () => {
      const { screen } = openList();
      expect(rows(screen)).toHaveLength(13);
      expect(rows(screen).map((row) => text(row.querySelector(".level-row-title")))).toEqual(levels.map(({ title }) => title));
      expect(text(rows(screen)[1].querySelector(".level-row-notes"))).toBe("Do Mi•, new Sol");
      expect(screen.querySelector(".level-card")).toBeNull();
    });

    it("recommends doing the levels in order", () => {
      const { screen } = openList();
      expect(text(screen.querySelector(".level-list-hint"))).toBe(
        "Doing the levels in order is recommended, but you can practise any of them.",
      );
    });

    it("gives each level's status in words, with a symbol, and marks the selected one", () => {
      const { screen } = openList();
      const statuses = rows(screen).map((row) => text(row.querySelector(".level-status")));
      expect(statuses.slice(0, 3)).toEqual(["Passed", "SuggestedSelected", "Not yet passed"]);
      expect(rows(screen).map((row) => text(row.querySelector(".level-symbol"))).slice(0, 3)).toEqual(["✓", "→", "○"]);
      expect(rows(screen)[1].getAttribute("aria-current")).toBe("true");
      expect(rows(screen).filter((row) => row.hasAttribute("aria-current"))).toHaveLength(1);
    });

    it("selects any level and returns to the start card", () => {
      const { model, screen } = openList();
      rows(screen)[8].click();
      expect(model.selectedLevel).toBe(levels[8]);
      expect(text(screen.querySelector(".level-position"))).toBe("Level 9 of 13");
      expect(document.activeElement).toBe(button(screen, "Start"));
    });

    it("goes back to the start card without changing the selection", () => {
      const { model, screen } = openList();
      expect(document.activeElement).toBe(button(screen, "‹ Practice"));
      button(screen, "‹ Practice").click();
      expect(model.selectedLevel).toBe(levels[1]);
      expect(screen.querySelector(".level-card")).not.toBeNull();
      expect(document.activeElement).toBe(button(screen, "All levels ›"));
    });
  });

  describe("during a question", () => {
    it("shows the level's title instead of the Notes picker, and End", () => {
      const { session, screen } = pathSetup(true);
      session.level = levels[5];
      session.next();
      expect(text(screen.querySelector(".header-level"))).toBe("Level 6 · Fa");
      expect(screen.querySelector("[data-role=noteSet]")).toBeNull();
      expect(button(screen, "End")).toBeDefined();
    });

    it("dims the keys outside the level's notes", () => {
      const { model, session, screen } = pathSetup(true);
      model.updateSettings({ noteSetID: "chromatic" });
      session.level = levels[0];
      session.next();
      const lit = [...screen.querySelectorAll<HTMLElement>(".piano-key:not(.dimmed)")].map((key) => Number(key.dataset.pitch));
      expect(lit).toEqual([60, 67, 72]);
    });
  });

  describe("the end of the session", () => {
    function finish(level: Level | undefined, answered = 10, passed: Level[] = [], prepare = (_: FakeModel) => {}) {
      const context = pathSetup(true);
      prepare(context.model);
      context.session.level = level;
      for (let index = 0; index < answered; index++) {
        context.session.answeredPitch = undefined;
        context.session.answer(64);
      }
      context.session.passedLevels = passed;
      context.session.end();
      return context;
    }

    it("says the level passed and offers the next suggested level", async () => {
      const { model, session, screen } = finish(levels[5], 10, levels.slice(0, 6), (model) => passLevel(model, 5));
      expect(text(screen.querySelector(".level-result"))).toBe("✓ Level 6 · Fa passed");
      expect(text(screen.querySelector(".earlier-passed"))).toBe("Also marked passed: Levels 1–5");
      expect(text(screen.querySelector(".next-level"))).toBe("Next: Level 7 · Ti");
      expect(screen.querySelector(".unlock-rows")).toBeNull();
      expect(screen.querySelector("[data-action=restart]")).toBeNull();
      button(screen, "Start Level 7").click();
      await Promise.resolve();
      await Promise.resolve();
      expect(model.selectedLevel).toBe(levels[6]);
      expect(session.resetCalls).toBe(1);
      expect(session.startCalls).toBe(1);
    });

    it("lists earlier levels marked passed as ranges, and names a single one", () => {
      const several = finish(levels[5], 10, [levels[0], levels[2], levels[3], levels[5]]).screen;
      expect(text(several.querySelector(".earlier-passed"))).toBe("Also marked passed: Levels 1, 3–4");
      const one = finish(levels[1], 10, [levels[0], levels[1]]).screen;
      expect(text(one.querySelector(".earlier-passed"))).toBe("Also marked passed: Level 1");
      const none = finish(levels[1], 10, [levels[1]]).screen;
      expect(none.querySelector(".earlier-passed")).toBeNull();
    });

    it("says every level is passed after the last one", () => {
      const everyLevel = { majorKeys: { passedLevelIDs: levels.map(({ id }) => id) } };
      const { screen } = finish(levels[12], 10, [levels[12]], (model) => {
        const storage = new FakeStorage();
        storage.setItem("earTrainer.pathProgress", JSON.stringify(everyLevel));
        model.practicePath = new PracticePath(storage);
      });
      expect(text(screen.querySelector(".next-level"))).toBe("Every level passed");
      expect(button(screen, "Practice Again")).toBeDefined();
    });

    it("shows what passing still takes when the level isn't passed", () => {
      const { screen } = finish(levels[0]);
      expect(screen.querySelector(".level-result")).toBeNull();
      expect(text(screen.querySelector(".unlock-heading"))).toBe("To pass Level 1");
      expect(screen.querySelectorAll(".unlock-rows .row")).toHaveLength(4);
      expect(screen.querySelector(".short-session")).toBeNull();
      expect(button(screen, "Practice Again")).toBeDefined();
    });

    it("says a short session doesn't count", () => {
      const { screen } = finish(levels[0], 4);
      expect(text(screen.querySelector(".short-session"))).toBe("Sessions of fewer than 10 answers don't count toward passing.");
    });

    it("keeps the comparison with recent sessions", () => {
      const context = pathSetup(true);
      const record = levelSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z");
      context.model.recordSession(record);
      context.session.level = levels[0];
      context.session.sessionRecord = record;
      context.session.end();
      expect(text(context.screen.querySelector(".comparison"))).toBe("Your first Level 1 · Do, Sol session with a cadence");
    });

    it("says which levels a free practice session passed", () => {
      const { screen } = finish(undefined, 10, [levels[1]]);
      expect(text(screen.querySelector(".level-result"))).toBe("✓ Level 2 · Mi passed");
      expect(screen.querySelector(".unlock-rows")).toBeNull();
      expect(button(screen, "Practice Again")).toBeDefined();
    });
  });

  describe("melody", () => {
    const melodyItem = { id: "melody", key: 0, given: [], expected: [{ degree: 0, octave: 0 }, { degree: 4, octave: 0 }, { degree: 7, octave: 0 }] } as const;

    function melodySetup() {
      const context = setup();
      context.session.exerciseType = "dictation";
      context.session.instruction = "Write down the 3-note melody";
      context.session.item = { ...melodyItem, given: [], expected: [...melodyItem.expected] };
      context.session.answerSlots = [undefined, undefined, undefined];
      context.screen.session = context.session;
      return context;
    }

    const slots = (screen: HTMLElement) => [...screen.querySelectorAll(".slot")];

    it("offers the exercise and the melody options on the free practice start card", () => {
      const { model, screen } = setup(false);
      expect([...screen.querySelectorAll("[data-role=exerciseType] option")].map((option) => option.textContent)).toEqual(["Name the note", "Melody"]);
      expect(screen.querySelector("[data-role=dictationLength]")).toBeNull();
      model.settings = { ...model.settings, exerciseType: "dictation" };
      model.updateSettings({});
      expect(screen.querySelector<HTMLSelectElement>("[data-role=dictationLength]")!.value).toBe("3");
      expect([...screen.querySelectorAll("[data-role=dictationLength] option")].map((option) => option.textContent)).toEqual(["2", "3", "4", "5", "6"]);
      expect(screen.querySelector<HTMLInputElement>("[data-role=dictationStartOnDo]")!.checked).toBe(true);
    });

    it("keeps the exercise choice off the path", () => {
      const { screen } = setup(false, "path");
      expect(screen.querySelector("[data-role=exerciseType]")).toBeNull();
    });

    it("updates the exercise settings from the start card", () => {
      const { model, screen } = setup(false);
      const exercise = screen.querySelector<HTMLSelectElement>("[data-role=exerciseType]")!;
      exercise.value = "dictation";
      exercise.dispatchEvent(new Event("change", { bubbles: true }));
      model.updateSettings({});
      const length = screen.querySelector<HTMLSelectElement>("[data-role=dictationLength]")!;
      length.value = "5";
      length.dispatchEvent(new Event("change", { bubbles: true }));
      const startOnDo = screen.querySelector<HTMLInputElement>("[data-role=dictationStartOnDo]")!;
      startOnDo.checked = false;
      startOnDo.dispatchEvent(new Event("change", { bubbles: true }));
      expect(model.updates).toEqual([{ exerciseType: "dictation" }, {}, { dictationLength: 5 }, { dictationStartOnDo: false }]);
    });

    it("shows the instruction, empty slots and a disabled Delete button", () => {
      const { screen } = melodySetup();
      expect(screen.querySelector(".feedback")!.textContent).toBe("Write down the 3-note melody");
      expect(slots(screen)).toHaveLength(3);
      expect(slots(screen).every((slot) => slot.classList.contains("empty"))).toBe(true);
      expect(screen.querySelector<HTMLButtonElement>("[aria-label='Delete last note']")!.disabled).toBe(true);
      expect(button(screen, "Replay Melody")).toBeDefined();
      expect(screen.querySelector("[data-action=next]")).toBeNull();
    });

    it("shows a filled slot as its note name, with every selected label style", () => {
      const { model, session, screen } = melodySetup();
      session.answerSlots = [4, undefined, undefined];
      session.changed();
      expect(slots(screen)[0].textContent).toBe("mi");
      expect(screen.querySelector<HTMLButtonElement>("[aria-label='Delete last note']")!.disabled).toBe(false);
      model.settings = { ...model.settings, labelStyles: ["solfege", "number"] };
      model.updateSettings({});
      expect(slots(screen)[0].textContent).toBe("mi3");
    });

    it("deletes the last note with the button and with Backspace", () => {
      const { session, screen } = melodySetup();
      session.answerSlots = [0, undefined, undefined];
      session.changed();
      screen.querySelector<HTMLButtonElement>("[aria-label='Delete last note']")!.click();
      press("Backspace");
      expect(session.deleteLastCalls).toBe(2);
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
      expect(screen.querySelector(".verdict")!.textContent).toContain("Not quite");
      expect(screen.querySelector(".verdict")!.textContent).toContain("The melody was do, mi, sol");
      expect(screen.querySelector(".feedback")!.getAttribute("role")).toBe("status");
      expect(screen.querySelector<HTMLButtonElement>("[aria-label='Delete last note']")!.disabled).toBe(true);
      expect(screen.querySelector("[data-action=next]")).not.toBeNull();
    });

    it("says Correct when every note is right", () => {
      const { session, screen } = melodySetup();
      session.answerSlots = [0, 4, 7];
      session.noteResults = [0, 4, 7].map((degree) => ({ expected: degree as 0, answered: degree as 0, correct: true }));
      session.changed();
      expect(screen.querySelector(".verdict")!.textContent).toContain("Correct");
    });

    it("replays the melody with the Replay Melody button", () => {
      const { session, screen } = melodySetup();
      button(screen, "Replay Melody").click();
      expect(session.replayNoteCalls).toBe(1);
    });

    it("has no answer slots for a one-note question", () => {
      const { screen } = setup();
      expect(screen.querySelector(".answer-slots")).toBeNull();
      expect(button(screen, "Replay Note")).toBeDefined();
    });
  });
});
