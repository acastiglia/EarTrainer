import { beforeEach, describe, expect, it } from "vitest";
import "../../src/ui";
import { tabFromHash } from "../../src/ui/earTrainerApp";
import type { EarTrainerApp } from "../../src/ui/earTrainerApp";
import { FakeModel, FakeSession, mount } from "./fakes";

function setup(hash = "") {
  location.hash = hash;
  const app = mount(document.createElement("ear-trainer-app") as EarTrainerApp);
  app.model = new FakeModel();
  app.session = new FakeSession();
  return app;
}

function visibleScreens(app: HTMLElement): string[] {
  return [...app.querySelectorAll("main > *")].filter((screen) => !screen.hasAttribute("hidden")).map((screen) => screen.localName);
}

function goTo(hash: string): void {
  location.hash = hash;
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

describe("tabFromHash", () => {
  it("falls back to practice for unknown hashes", () => {
    expect(tabFromHash("")).toBe("practice");
    expect(tabFromHash("#nonsense")).toBe("practice");
    expect(tabFromHash("#settings")).toBe("settings");
  });
});

describe("ear-trainer-app", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("shows practice by default with three tabs", () => {
    const app = setup();
    expect(visibleScreens(app)).toEqual(["practice-screen"]);
    expect([...app.querySelectorAll("nav a")].map((link) => link.textContent)).toEqual(["Practice", "Progress", "Settings"]);
  });

  it("opens the tab named by the hash", () => {
    expect(visibleScreens(setup("#settings"))).toEqual(["settings-screen"]);
  });

  it("switches tabs when the hash changes and marks the current tab", () => {
    const app = setup();
    goTo("#progress");
    expect(visibleScreens(app)).toEqual(["progress-screen"]);
    expect(app.querySelector('nav [aria-current="page"]')!.textContent).toBe("Progress");
  });

  it("keeps the practice screen mounted across tab switches", () => {
    const app = setup();
    const practice = app.querySelector("practice-screen");
    goTo("#settings");
    goTo("#practice");
    expect(app.querySelector("practice-screen")).toBe(practice);
    expect(visibleScreens(app)).toEqual(["practice-screen"]);
  });

  it("passes the model down to the screens", () => {
    const app = setup("#settings");
    expect(app.querySelector("settings-screen select")).not.toBeNull();
  });

  it("tells the session when the Practice tab is left and shown again, so it can silence the drone", () => {
    const app = setup();
    const session = app.session as FakeSession;
    goTo("#progress");
    goTo("#settings");
    goTo("#practice");
    expect(session.shown).toEqual([false, true]);
  });
});
