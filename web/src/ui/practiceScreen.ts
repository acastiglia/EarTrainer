import { degreeLabel, degreesOf, degreePresets, isDegreePreset, keyName, keyboardPitches, presetTitle } from "../core";
import type { DegreeLabelStyle, Key, ScaleDegree } from "../core";
import { changeEvent } from "../app/contracts";
import type { AppModelApi, PracticeSessionApi } from "../app/contracts";
import { escapeHtml } from "./html";
import type { KeyPressDetail, PianoKeyboard } from "./pianoKeyboard";
import { whitePitches } from "./pianoLayout";
import { typingPitch } from "./typingKeyboard";

const formControls = new Set(["INPUT", "SELECT", "TEXTAREA"]);

export class PracticeScreen extends HTMLElement {
  private _model: AppModelApi | undefined;
  private _session: PracticeSessionApi | undefined;
  private panel = document.createElement("div");
  private keyboard = document.createElement("piano-keyboard") as PianoKeyboard;
  private isStarting = false;

  get model(): AppModelApi | undefined { return this._model; }
  set model(value: AppModelApi | undefined) {
    this._model?.removeEventListener(changeEvent, this.render);
    this._model = value;
    this._model?.addEventListener(changeEvent, this.render);
    this.render();
  }

  get session(): PracticeSessionApi | undefined { return this._session; }
  set session(value: PracticeSessionApi | undefined) {
    this._session?.removeEventListener(changeEvent, this.render);
    this._session = value;
    this._session?.addEventListener(changeEvent, this.render);
    this.render();
  }

  connectedCallback(): void {
    this.panel.className = "question-panel-slot";
    this.keyboard.className = "keyboard-slot";
    this.panel.addEventListener("click", this.onClick);
    this.panel.addEventListener("change", this.onChange);
    this.keyboard.addEventListener("key-press", this.onKeyPress);
    this.append(this.panel, this.keyboard);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    this.render();
  }

  disconnectedCallback(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
  }

  private render = (): void => {
    if (!this.isConnected || !this._model || !this._session) return;
    const started = this._session.hasStarted;
    this.keyboard.hidden = !started;
    this.panel.innerHTML = started ? this.questionPanelMarkup(this._model, this._session) : startMarkup();
    if (started) this.updateKeyboard(this._model, this._session);
  };

  private updateKeyboard(model: AppModelApi, session: PracticeSessionApi): void {
    this.keyboard.key = session.question.key;
    const range = keyboardPitches(model.settings.keyboardRange, session.question.key);
    this.keyboard.range = range;
    this.keyboard.style.setProperty("--white-keys", String(whitePitches(range).length));
    this.keyboard.labelStyles = model.settings.labelStyles;
    this.keyboard.activeDegrees = model.settings.dimUnusedKeys ? new Set(degreesOf(model.settings.preset)) : undefined;
    this.keyboard.litPitches = session.litPitches;
    this.keyboard.answeredPitch = session.answeredPitch;
    this.keyboard.answeredCorrectly = session.answeredCorrectly;
  }

  private questionPanelMarkup(model: AppModelApi, session: PracticeSessionApi): string {
    return (
      `<section class="question-panel">` +
      headerMarkup(keyName(session.question.key), model.settings.preset) +
      `<div class="controls"><button data-action="replay-note">Replay Note</button>` +
      `<button data-action="replay-key">Replay Key</button></div>` +
      scoreMarkup(session) +
      feedbackMarkup(session, targetLabel(model.settings.labelStyles, session.question.degree, session.question.key)) +
      `</section>`
    );
  }

  private onClick = (event: Event): void => {
    const action = (event.target as Element).closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action === "start") void this.start();
    if (action === "replay-note") this._session?.replayNote();
    if (action === "replay-key") this._session?.replayContext();
    if (action === "next") this._session?.next();
  };

  private onChange = (event: Event): void => {
    const target = event.target as HTMLSelectElement;
    if (target.dataset.role === "preset" && isDegreePreset(target.value)) {
      this._model?.updateSettings({ preset: target.value });
    }
  };

  private onKeyPress = (event: Event): void => {
    this._session?.answer((event as CustomEvent<KeyPressDetail>).detail.pitch);
  };

  private async start(): Promise<void> {
    if (!this._model || !this._session || this.isStarting) return;
    this.isStarting = true;
    try {
      await this._model.player.unlock();
      await this._session.start();
    } finally {
      this.isStarting = false;
      this.render();
    }
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.acceptsShortcuts(event)) return;
    const session = this._session!;
    if (event.key === " ") {
      session.replayNote();
    } else if (event.key === "Enter") {
      if (!session.isAnswered) return;
      session.next();
    } else {
      const pitch = typingPitch(event.key);
      if (pitch === undefined) return;
      session.answer(pitch);
    }
    event.preventDefault();
  };

  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.key === " " && this.acceptsShortcuts(event)) event.preventDefault();
  };

  private acceptsShortcuts(event: KeyboardEvent): boolean {
    if (!this._session?.hasStarted || this.closest("[hidden]")) return false;
    if (event.ctrlKey || event.metaKey || event.altKey) return false;
    return !formControls.has((event.target as Element | null)?.tagName ?? "");
  }
}

function targetLabel(styles: readonly DegreeLabelStyle[], degree: ScaleDegree, key: Key): string {
  const [first = "solfege", ...others] = styles;
  const label = degreeLabel(first, degree, key);
  if (others.length === 0) return label;
  return `${label} (${others.map((style) => degreeLabel(style, degree, key)).join(", ")})`;
}

function startMarkup(): string {
  return `<button class="start-button" data-action="start">Start</button>`;
}

function headerMarkup(keyTitle: string, selectedPreset: string): string {
  const options = degreePresets
    .map((preset) => `<option value="${preset}"${preset === selectedPreset ? " selected" : ""}>${escapeHtml(presetTitle(preset))}</option>`)
    .join("");
  return (
    `<div class="question-header"><h2>${escapeHtml(keyTitle)}</h2>` +
    `<select data-role="preset" aria-label="Notes">${options}</select></div>`
  );
}

function scoreMarkup(session: PracticeSessionApi): string {
  const { correct, answered, streak } = session.score;
  return `<p class="score"><span>${correct}/${answered} correct</span><span>Streak ${streak}</span></p>`;
}

function feedbackMarkup(session: PracticeSessionApi, targetLabel: string): string {
  if (!session.isAnswered) return `<p class="feedback prompt">Which note was it?</p>`;
  const correct = session.answeredCorrectly;
  return (
    `<div class="feedback answer ${correct ? "correct" : "wrong"}">` +
    `<span class="icon" aria-hidden="true">${correct ? "✓" : "✗"}</span>` +
    `<div class="verdict"><strong>${correct ? "Correct" : "Not quite"}</strong>` +
    `<span>The note was ${escapeHtml(targetLabel)}</span></div>` +
    `<button class="primary" data-action="next">Next</button></div>`
  );
}
