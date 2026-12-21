import { beforeEach, describe, expect, it } from "vitest";
import "../../src/ui";
import type { ProgressScreen } from "../../src/ui/progressScreen";
import type { SettingsScreen } from "../../src/ui/settingsScreen";
import { FakeModel, mount } from "./fakes";

function progress(model: FakeModel): ProgressScreen {
  const screen = mount(document.createElement("progress-screen") as ProgressScreen);
  screen.model = model;
  return screen;
}

function settings(model: FakeModel): SettingsScreen {
  const screen = mount(document.createElement("settings-screen") as SettingsScreen);
  screen.model = model;
  return screen;
}

function checkedStyles(screen: HTMLElement): string[] {
  return [...screen.querySelectorAll<HTMLInputElement>("[name=labelStyles]:checked")].map((box) => box.value);
}

function toggle(screen: HTMLElement, style: string): void {
  const box = screen.querySelector<HTMLInputElement>(`[name=labelStyles][value=${style}]`)!;
  box.checked = !box.checked;
  box.dispatchEvent(new Event("change", { bubbles: true }));
}

function change(control: HTMLInputElement | HTMLSelectElement, value: string, type = "change"): void {
  control.value = value;
  control.dispatchEvent(new Event(type, { bubbles: true }));
}

describe("progress-screen", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("shows the empty state without answers", () => {
    const screen = progress(new FakeModel());
    expect(screen.textContent).toContain("No answers yet");
    expect(screen.querySelector(".degree-row")).toBeNull();
  });

  it("shows a row per degree with counts and dashes for untried degrees", () => {
    const model = new FakeModel();
    model.record(0, 0);
    model.record(0, 0);
    model.record(0, 2);
    const rows = progress(model).querySelectorAll(".degree-row");
    expect(rows).toHaveLength(12);
    expect(rows[0].textContent).toContain("do");
    expect(rows[0].textContent).toContain("2/3");
    expect(rows[1].textContent).toBe("ra–");
  });

  it("colours bars green at 80% and above, orange from 50%, red below", () => {
    const model = new FakeModel();
    for (let i = 0; i < 4; i++) model.record(0, 0);
    model.record(0, 2);
    model.record(2, 2);
    model.record(2, 0);
    model.record(4, 0);
    const bars = progress(model).querySelectorAll(".bar");
    expect([...bars].map((bar) => bar.className)).toEqual(["bar good", "bar fair", "bar poor"]);
  });

  it("lists mix-ups, most common first, limited to five", () => {
    const model = new FakeModel();
    model.record(0, 2);
    for (let i = 0; i < 3; i++) model.record(4, 5);
    for (const answered of [1, 3, 6, 8, 10]) model.record(7, answered as 1);
    const rows = [...progress(model).querySelectorAll(".confusion-row")];
    expect(rows).toHaveLength(5);
    expect(rows[0].textContent).toBe("You hear mi as fa3×");
  });

  it("uses the first non-note-name style and updates on model changes", () => {
    const model = new FakeModel();
    model.updateSettings({ labelStyles: ["noteName", "number"] });
    const screen = progress(model);
    model.record(0, 2);
    expect(screen.querySelector(".confusion-row")!.textContent).toBe("You hear 1 as 21×");
  });

  it("falls back to solfège when only note names are chosen", () => {
    const model = new FakeModel();
    model.updateSettings({ labelStyles: ["noteName"] });
    model.record(0, 0);
    expect(progress(model).querySelector(".degree-row")!.textContent).toContain("do");
  });

  it("hides the reset button in the empty state", () => {
    expect(progress(new FakeModel()).querySelector("[data-action=reset]")).toBeNull();
  });

  it("asks for confirmation before resetting progress", () => {
    const model = new FakeModel();
    model.record(0, 0);
    const screen = progress(model);
    screen.querySelector<HTMLElement>("[data-action=reset]")!.click();
    expect(model.resetCalls).toBe(0);
    expect(screen.textContent).toContain("Reset all progress?");
    screen.querySelector<HTMLElement>("[data-action=confirm-reset]")!.click();
    expect(model.resetCalls).toBe(1);
    expect(screen.textContent).toContain("No answers yet");
  });

  it("cancelling the confirmation resets nothing", () => {
    const model = new FakeModel();
    model.record(0, 0);
    const screen = progress(model);
    screen.querySelector<HTMLElement>("[data-action=reset]")!.click();
    screen.querySelector<HTMLElement>("[data-action=cancel-reset]")!.click();
    expect(model.resetCalls).toBe(0);
    expect(screen.querySelector("[data-action=reset]")).not.toBeNull();
  });
});

describe("settings-screen", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("reflects the current settings", () => {
    const model = new FakeModel();
    model.updateSettings({
      labelStyles: ["number", "noteName"],
      keyboardRange: "twoOctaves",
      context: "drone",
      noteDuration: 0.45,
      instrument: "synth",
    });
    const screen = settings(model);
    expect(checkedStyles(screen)).toEqual(["number", "noteName"]);
    expect(screen.querySelector<HTMLSelectElement>("[name=keyboardRange]")!.value).toBe("twoOctaves");
    expect(screen.querySelector<HTMLSelectElement>("[name=context]")!.value).toBe("drone");
    expect(screen.querySelector<HTMLSelectElement>("[name=instrument]")!.value).toBe("synth");
    expect(screen.querySelector("output")!.textContent).toBe("0.45");
  });

  it("offers the piano and the synthesizer as the sound, piano first", () => {
    const select = settings(new FakeModel()).querySelector<HTMLSelectElement>("[name=instrument]")!;
    expect([...select.options].map((option) => option.textContent)).toEqual(["Piano", "Synthesizer"]);
    expect(select.value).toBe("piano");
  });

  it("updates the sound through the model and follows changes to it", () => {
    const model = new FakeModel();
    const screen = settings(model);
    const select = screen.querySelector<HTMLSelectElement>("[name=instrument]")!;
    change(select, "synth");
    expect(model.updates).toEqual([{ instrument: "synth" }]);
    model.updateSettings({ instrument: "piano" });
    expect(select.value).toBe("piano");
  });

  it("restarts the audio from Playback, then plays a test note, without touching the settings", async () => {
    const model = new FakeModel();
    const screen = settings(model);
    const button = screen.querySelector<HTMLButtonElement>("[data-action=restart-audio]")!;
    expect(button.textContent).toBe("Restart audio");
    expect(button.closest("section")!.textContent).toContain("Playback");
    button.click();
    expect(model.restartCalls).toBe(1);
    await Promise.resolve();
    expect(model.played).toHaveLength(1);
    expect(model.updates).toEqual([]);
    const status = screen.querySelector<HTMLElement>("[data-audio-status]")!;
    expect(status.hidden).toBe(false);
    expect(status.textContent).toBe("Audio: running · 48 kHz · 2 made");
  });

  it("offers Repeated notes in an Advanced section after the other settings, with an explanation", () => {
    const screen = settings(new FakeModel());
    const select = screen.querySelector<HTMLSelectElement>("[name=repeatedNotes]")!;
    expect([...select.options].map((option) => option.textContent)).toEqual(["Never", "Rarely", "Sometimes", "Any time"]);
    expect(select.querySelector<HTMLOptionElement>("option[selected]")!.value).toBe("sometimes");
    const sections = [...screen.querySelectorAll("section")];
    const advanced = sections.at(-2)!;
    expect(sections.at(-1)!.querySelector(".section-title")!.textContent).toBe("About");
    expect(advanced.querySelector(".section-title")!.textContent).toBe("Advanced");
    expect(advanced.contains(select)).toBe(true);
    expect(advanced.querySelector(".section-footer")!.textContent).toContain("note just asked");
  });

  it("updates repeated notes through the model and follows changes to it", () => {
    const model = new FakeModel();
    const screen = settings(model);
    const select = screen.querySelector<HTMLSelectElement>("[name=repeatedNotes]")!;
    change(select, "anyTime");
    expect(model.updates).toEqual([{ repeatedNotes: "anyTime" }]);
    model.updateSettings({ repeatedNotes: "never" });
    expect(select.value).toBe("never");
  });

  it("offers Weight weak notes, off by default, in the Advanced section with its explanation", () => {
    const screen = settings(new FakeModel());
    const box = screen.querySelector<HTMLInputElement>("[name=weightWeakNotes]")!;
    expect(box.checked).toBe(false);
    expect(box.closest(".row")!.textContent).toBe("Weight weak notes");
    const advanced = [...screen.querySelectorAll("section")].at(-2)!;
    expect(advanced.contains(box)).toBe(true);
    expect(advanced.querySelector(".section-footer")!.textContent).toContain("Weight weak notes asks the notes you miss more often");
  });

  it("toggles Weight weak notes through the model and follows changes to it", () => {
    const model = new FakeModel();
    const screen = settings(model);
    const box = screen.querySelector<HTMLInputElement>("[name=weightWeakNotes]")!;
    box.checked = true;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    expect(model.updates).toEqual([{ weightWeakNotes: true }]);
    model.updateSettings({ weightWeakNotes: false });
    expect(box.checked).toBe(false);
  });

  it("links to the source code in a new tab", () => {
    const link = settings(new FakeModel()).querySelector<HTMLAnchorElement>("a.link-row")!;
    expect(link.getAttribute("href")).toBe("https://github.com/acastiglia/EarTrainer");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener");
    expect(link.textContent).toBe("Source codeGitHub ›");
  });

  it("credits the piano samples with links to their source and licence", () => {
    const credit = settings(new FakeModel()).querySelector(".credit")!;
    expect(credit.textContent).toBe("Piano samples: Salamander Grand Piano by Alexander Holm, CC BY 3.0");
    expect([...credit.querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual([
      "https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html",
      "https://creativecommons.org/licenses/by/3.0/",
    ]);
  });

  it("toggles each label style independently, in style order", () => {
    const model = new FakeModel();
    const screen = settings(model);
    toggle(screen, "noteName");
    toggle(screen, "number");
    toggle(screen, "solfege");
    expect(model.updates).toEqual([
      { labelStyles: ["solfege", "noteName"] },
      { labelStyles: ["solfege", "number", "noteName"] },
      { labelStyles: ["number", "noteName"] },
    ]);
    expect(checkedStyles(screen)).toEqual(["number", "noteName"]);
  });

  it("toggles the I arpeggio on each new key", () => {
    const model = new FakeModel();
    const screen = settings(model);
    const box = screen.querySelector<HTMLInputElement>("[name=playKeyArpeggio]")!;
    expect(box.checked).toBe(true);
    box.checked = false;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    expect(model.updates).toEqual([{ playKeyArpeggio: false }]);
  });

  it("toggles going to the next question automatically", () => {
    const model = new FakeModel();
    const screen = settings(model);
    const box = screen.querySelector<HTMLInputElement>("[name=autoAdvance]")!;
    expect(box.checked).toBe(false);
    box.checked = true;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    expect(model.updates).toEqual([{ autoAdvance: true }]);
  });

  it("toggles dimming of notes outside the exercise", () => {
    const model = new FakeModel();
    const screen = settings(model);
    const box = screen.querySelector<HTMLInputElement>("[name=dimUnusedKeys]")!;
    expect(box.checked).toBe(true);
    box.checked = false;
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.dispatchEvent(new Event("change", { bubbles: true }));
    expect(model.updates).toEqual([{ dimUnusedKeys: false }]);
  });

  it("allows every label style to be unchecked", () => {
    const model = new FakeModel();
    toggle(settings(model), "solfege");
    expect(model.updates).toEqual([{ labelStyles: [] }]);
  });

  it("updates the keyboard range, context and note length through the model", () => {
    const model = new FakeModel();
    const screen = settings(model);
    change(screen.querySelector("[name=keyboardRange]")!, "twoOctaves");
    change(screen.querySelector("[name=context]")!, "drone");
    change(screen.querySelector("[name=noteDuration]")!, "0.8", "input");
    expect(model.updates).toEqual([{ keyboardRange: "twoOctaves" }, { context: "drone" }, { noteDuration: 0.8 }]);
    expect(screen.querySelector("output")!.textContent).toBe("0.80");
  });

  it("keeps the slider element while its value changes", () => {
    const screen = settings(new FakeModel());
    const slider = screen.querySelector("[name=noteDuration]");
    change(slider as HTMLInputElement, "0.5", "input");
    expect(screen.querySelector("[name=noteDuration]")).toBe(slider);
  });
});
