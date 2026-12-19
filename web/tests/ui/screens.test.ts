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

  it("uses the label style and updates on model changes", () => {
    const model = new FakeModel();
    model.updateSettings({ labelStyle: "noteName" });
    const screen = progress(model);
    model.record(0, 2);
    expect(screen.querySelector(".confusion-row")!.textContent).toBe("You hear C as D1×");
  });
});

describe("settings-screen", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("reflects the current settings", () => {
    const model = new FakeModel();
    model.updateSettings({ labelStyle: "number", context: "drone", noteDuration: 0.45 });
    const screen = settings(model);
    expect(screen.querySelector<HTMLSelectElement>("[name=labelStyle]")!.value).toBe("number");
    expect(screen.querySelector<HTMLSelectElement>("[name=context]")!.value).toBe("drone");
    expect(screen.querySelector("output")!.textContent).toBe("0.45");
  });

  it("updates the label style, context and note length through the model", () => {
    const model = new FakeModel();
    const screen = settings(model);
    change(screen.querySelector("[name=labelStyle]")!, "noteName");
    change(screen.querySelector("[name=context]")!, "drone");
    change(screen.querySelector("[name=noteDuration]")!, "0.8", "input");
    expect(model.updates).toEqual([{ labelStyle: "noteName" }, { context: "drone" }, { noteDuration: 0.8 }]);
    expect(screen.querySelector("output")!.textContent).toBe("0.80");
  });

  it("keeps the slider element while its value changes", () => {
    const screen = settings(new FakeModel());
    const slider = screen.querySelector("[name=noteDuration]");
    change(slider as HTMLInputElement, "0.5", "input");
    expect(screen.querySelector("[name=noteDuration]")).toBe(slider);
  });

  it("asks for confirmation before resetting progress", () => {
    const model = new FakeModel();
    const screen = settings(model);
    screen.querySelector<HTMLElement>("[data-action=reset]")!.click();
    expect(model.resetCalls).toBe(0);
    expect(screen.textContent).toContain("Reset all progress?");
    screen.querySelector<HTMLElement>("[data-action=confirm-reset]")!.click();
    expect(model.resetCalls).toBe(1);
    expect(screen.querySelector("[data-action=reset]")).not.toBeNull();
  });

  it("cancelling the confirmation resets nothing", () => {
    const model = new FakeModel();
    const screen = settings(model);
    screen.querySelector<HTMLElement>("[data-action=reset]")!.click();
    screen.querySelector<HTMLElement>("[data-action=cancel-reset]")!.click();
    expect(model.resetCalls).toBe(0);
    expect(screen.querySelector("[data-action=reset]")).not.toBeNull();
  });
});
