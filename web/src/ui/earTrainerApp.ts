import type { AppModelApi, PracticeSessionApi } from "../app/contracts";
import { escapeHtml } from "./html";
import { PracticeScreen } from "./practiceScreen";
import { ProgressScreen } from "./progressScreen";
import { SettingsScreen } from "./settingsScreen";

const tabs = [
  { id: "practice", title: "Practice" },
  { id: "progress", title: "Progress" },
  { id: "settings", title: "Settings" },
] as const;

type TabId = (typeof tabs)[number]["id"];

export function tabFromHash(hash: string): TabId {
  return tabs.find((tab) => `#${tab.id}` === hash)?.id ?? "practice";
}

export class EarTrainerApp extends HTMLElement {
  private _model: AppModelApi | undefined;
  private _session: PracticeSessionApi | undefined;
  private screens: Record<TabId, HTMLElement> = {
    practice: document.createElement("practice-screen"),
    progress: document.createElement("progress-screen"),
    settings: document.createElement("settings-screen"),
  };

  get model(): AppModelApi | undefined { return this._model; }
  set model(value: AppModelApi | undefined) {
    this._model = value;
    (this.screens.practice as PracticeScreen).model = value;
    (this.screens.progress as ProgressScreen).model = value;
    (this.screens.settings as SettingsScreen).model = value;
  }

  get session(): PracticeSessionApi | undefined { return this._session; }
  set session(value: PracticeSessionApi | undefined) {
    this._session = value;
    (this.screens.practice as PracticeScreen).session = value;
  }

  /** Whether the Practice tab was showing, so the session hears only of changes. */
  private wasPracticeShown = true;

  connectedCallback(): void {
    this.innerHTML = `<nav class="tab-bar" aria-label="Sections"></nav><main></main>`;
    this.querySelector("main")!.append(...Object.values(this.screens));
    window.addEventListener("hashchange", this.showSelectedTab);
    this.showSelectedTab();
  }

  disconnectedCallback(): void {
    window.removeEventListener("hashchange", this.showSelectedTab);
  }

  private showSelectedTab = (): void => {
    const selected = tabFromHash(location.hash);
    this.querySelector("nav")!.innerHTML = tabs
      .map(
        ({ id, title }) =>
          `<a href="#${id}"${id === selected ? ` aria-current="page"` : ""}>${escapeHtml(title)}</a>`,
      )
      .join("");
    for (const tab of tabs) this.screens[tab.id].hidden = tab.id !== selected;
    const isPracticeShown = selected === "practice";
    if (isPracticeShown !== this.wasPracticeShown) this._session?.setShown(isPracticeShown);
    this.wasPracticeShown = isPracticeShown;
  };
}
