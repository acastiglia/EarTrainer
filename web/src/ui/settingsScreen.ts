import { degreeLabelStyles, instrumentTitle, instruments, isInstrument, isKeyContext, isKeyboardRange, isRepeatedNotes, keyContextTitle, keyContexts, keyboardRangeTitle, keyboardRanges, labelStyleTitle, noteEvent, repeatedNotesOptions, repeatedNotesTitle } from "../core";
import { changeEvent } from "../app/contracts";
import type { DegreeLabelStyle } from "../core";
import type { AppModelApi } from "../app/contracts";
import { escapeHtml } from "./html";

const noteDurationRange = { min: 0.3, max: 1.0, step: 0.05 };

const advancedFooter =
  "Repeated notes sets how often the note just asked can come up again; Sometimes keeps the next note unpredictable. " +
  "Weight weak notes asks the notes you miss more often in free practice, as the path always does.";

/** Where the code lives, so learners who want to help know where to go. */
export const sourceCodeURL = "https://github.com/acastiglia/EarTrainer";

const aboutSection =
  `<section><h2 class="section-title">About</h2><div class="group">` +
  `<a class="row link-row" href="${sourceCodeURL}" target="_blank" rel="noopener">` +
  `<span>Source code</span><span class="secondary">GitHub ›</span></a></div>` +
  `<p class="section-footer">EarTrainer is free and open source. Bug reports, ideas and contributions are welcome.</p></section>`;

/** For when the browser stops the sound, as iOS Safari sometimes does after the page loses focus; keeps the session. */
const restartAudioRow =
  `<div class="row"><span>No sound?</span>` +
  `<button type="button" class="secondary-button" data-action="restart-audio">Restart audio</button></div>` +
  `<p class="audio-status secondary" data-audio-status hidden></p>`;

/** A short C after restarting, so the learner hears that sound is back. */
const testNote = [noteEvent([72], 0, 0.4)];

const pianoCredit =
  `<p class="credit">Piano samples: ` +
  `<a href="https://freepats.zenvoid.org/Piano/acoustic-grand-piano.html" target="_blank" rel="noopener">Salamander Grand Piano</a> ` +
  `by Alexander Holm, ` +
  `<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a></p>`;

export class SettingsScreen extends HTMLElement {
  private _model: AppModelApi | undefined;

  get model(): AppModelApi | undefined { return this._model; }
  set model(value: AppModelApi | undefined) {
    this._model?.removeEventListener(changeEvent, this.syncValues);
    this._model = value;
    this._model?.addEventListener(changeEvent, this.syncValues);
    this.render();
  }

  connectedCallback(): void {
    this.addEventListener("input", this.onInput);
    this.addEventListener("change", this.onInput);
    this.addEventListener("click", this.onClick);
    this.render();
  }

  disconnectedCallback(): void {
    this.removeEventListener("input", this.onInput);
    this.removeEventListener("change", this.onInput);
    this.removeEventListener("click", this.onClick);
  }

  private onClick = (event: Event): void => {
    const button = (event.target as Element).closest?.("[data-action=restart-audio]");
    const player = this._model?.player;
    if (!button || !player) return;
    // Restart synchronously inside the tap, then play the test note once the new output runs, and say how it stands.
    void player.restart().then(() => {
      player.play(testNote);
      const status = this.querySelector<HTMLElement>("[data-audio-status]");
      if (!status) return;
      status.textContent = `Audio: ${player.status}`;
      status.hidden = false;
    });
  };

  private render(): void {
    if (!this.isConnected || !this._model) return;
    const { labelStyles, context, noteDuration, keyboardRange, dimUnusedKeys, autoAdvance, playKeyArpeggio, instrument, repeatedNotes, weightWeakNotes } = this._model.settings;
    this.innerHTML =
      `<div class="readable">` +
      section("Labels", degreeLabelStyles.map((style) => labelStyleRow(style, labelStyles)).join("")) +
      section("Keyboard", selectRow("Keyboard range", "keyboardRange", keyboardRanges.map((value) => [value, keyboardRangeTitle(value)]), keyboardRange) + toggleRow("Dim notes outside the exercise", "dimUnusedKeys", dimUnusedKeys)) +
      section("Key", selectRow("Key context", "context", keyContexts.map((value) => [value, keyContextTitle(value)]), context)) +
      section(
        "Playback",
        selectRow("Sound", "instrument", instruments.map((value) => [value, instrumentTitle(value)]), instrument) +
          noteLengthRow(noteDuration) +
          restartAudioRow,
      ) +
      section(
        "Practice",
        toggleRow("Play the I arpeggio on each new key", "playKeyArpeggio", playKeyArpeggio) +
          toggleRow("Go to the next question automatically", "autoAdvance", autoAdvance),
      ) +
      section(
        "Advanced",
        selectRow("Repeated notes", "repeatedNotes", repeatedNotesOptions.map((value) => [value, repeatedNotesTitle(value)]), repeatedNotes) +
          toggleRow("Weight weak notes", "weightWeakNotes", weightWeakNotes),
        advancedFooter,
      ) +
      aboutSection +
      pianoCredit +
      `</div>`;
  }

  private syncValues = (): void => {
    if (!this.isConnected || !this._model) return;
    const { labelStyles, context, noteDuration, keyboardRange, instrument, repeatedNotes } = this._model.settings;
    for (const checkbox of this.querySelectorAll<HTMLInputElement>("[name=labelStyles]")) {
      checkbox.checked = labelStyles.includes(checkbox.value as DegreeLabelStyle);
    }
    this.setValue("keyboardRange", keyboardRange);
    const dim = this.querySelector<HTMLInputElement>("[name=dimUnusedKeys]");
    if (dim) dim.checked = this._model.settings.dimUnusedKeys;
    const advance = this.querySelector<HTMLInputElement>("[name=autoAdvance]");
    if (advance) advance.checked = this._model.settings.autoAdvance;
    const arpeggio = this.querySelector<HTMLInputElement>("[name=playKeyArpeggio]");
    if (arpeggio) arpeggio.checked = this._model.settings.playKeyArpeggio;
    const weightWeak = this.querySelector<HTMLInputElement>("[name=weightWeakNotes]");
    if (weightWeak) weightWeak.checked = this._model.settings.weightWeakNotes;
    this.setValue("context", context);
    this.setValue("instrument", instrument);
    this.setValue("repeatedNotes", repeatedNotes);
    this.setValue("noteDuration", String(noteDuration));
    const output = this.querySelector("output");
    if (output) output.textContent = noteDuration.toFixed(2);
  };

  private setValue(name: string, value: string): void {
    const control = this.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`);
    if (control && control.value !== value) control.value = value;
  }

  private onInput = (event: Event): void => {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (target.name === "labelStyles") {
      this._model?.updateSettings({ labelStyles: this.checkedLabelStyles() });
    } else if (target.name === "dimUnusedKeys" && event.type === "change") {
      this._model?.updateSettings({ dimUnusedKeys: (target as HTMLInputElement).checked });
    } else if (target.name === "playKeyArpeggio" && event.type === "change") {
      this._model?.updateSettings({ playKeyArpeggio: (target as HTMLInputElement).checked });
    } else if (target.name === "weightWeakNotes" && event.type === "change") {
      this._model?.updateSettings({ weightWeakNotes: (target as HTMLInputElement).checked });
    } else if (target.name === "autoAdvance" && event.type === "change") {
      this._model?.updateSettings({ autoAdvance: (target as HTMLInputElement).checked });
    } else if (target.name === "keyboardRange" && isKeyboardRange(target.value)) {
      this._model?.updateSettings({ keyboardRange: target.value });
    } else if (target.name === "instrument" && isInstrument(target.value)) {
      this._model?.updateSettings({ instrument: target.value });
    } else if (target.name === "repeatedNotes" && isRepeatedNotes(target.value)) {
      this._model?.updateSettings({ repeatedNotes: target.value });
    } else if (target.name === "context" && isKeyContext(target.value)) {
      this._model?.updateSettings({ context: target.value });
    } else if (target.name === "noteDuration") {
      this._model?.updateSettings({ noteDuration: Number(target.value) });
    }
  };

  private checkedLabelStyles(): DegreeLabelStyle[] {
    const checked = new Set(
      [...this.querySelectorAll<HTMLInputElement>("[name=labelStyles]:checked")].map((checkbox) => checkbox.value),
    );
    return degreeLabelStyles.filter((style) => checked.has(style));
  }
}

function section(title: string, rows: string, footer = ""): string {
  const heading = title ? `<h2 class="section-title">${escapeHtml(title)}</h2>` : "";
  const footerMarkup = footer ? `<p class="section-footer">${escapeHtml(footer)}</p>` : "";
  return `<section>${heading}<div class="group">${rows}</div>${footerMarkup}</section>`;
}

function selectRow(title: string, name: string, options: (readonly [string, string])[], selected: string): string {
  const optionsMarkup = options
    .map(([value, text]) => `<option value="${value}"${value === selected ? " selected" : ""}>${escapeHtml(text)}</option>`)
    .join("");
  return `<label class="row"><span>${escapeHtml(title)}</span><select name="${name}">${optionsMarkup}</select></label>`;
}

function labelStyleRow(style: DegreeLabelStyle, selected: readonly DegreeLabelStyle[]): string {
  const checked = selected.includes(style) ? " checked" : "";
  return (
    `<label class="row"><span>${escapeHtml(labelStyleTitle(style))}</span>` +
    `<input type="checkbox" name="labelStyles" value="${style}"${checked}></label>`
  );
}

function toggleRow(title: string, name: string, checked: boolean): string {
  return (
    `<label class="row"><span>${escapeHtml(title)}</span>` +
    `<input type="checkbox" name="${name}"${checked ? " checked" : ""}></label>`
  );
}

function noteLengthRow(noteDuration: number): string {
  const { min, max, step } = noteDurationRange;
  return (
    `<label class="row"><span>Note length</span><span class="slider">` +
    `<input type="range" name="noteDuration" min="${min}" max="${max}" step="${step}" value="${noteDuration}">` +
    `<output>${noteDuration.toFixed(2)}</output></span></label>`
  );
}
