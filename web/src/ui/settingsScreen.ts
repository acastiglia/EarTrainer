import { degreeLabelStyles, isDegreeLabelStyle, isKeyContext, keyContextTitle, keyContexts, labelStyleTitle } from "../core";
import { changeEvent } from "../app/contracts";
import type { AppModelApi } from "../app/contracts";
import { escapeHtml } from "./html";

const noteDurationRange = { min: 0.3, max: 1.0, step: 0.05 };

export class SettingsScreen extends HTMLElement {
  private _model: AppModelApi | undefined;
  private isConfirmingReset = false;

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

  private render(): void {
    if (!this.isConnected || !this._model) return;
    const { labelStyle, context, noteDuration } = this._model.settings;
    this.innerHTML =
      `<div class="readable">` +
      section("Labels", selectRow("Label style", "labelStyle", degreeLabelStyles.map((style) => [style, labelStyleTitle(style)]), labelStyle)) +
      section("Key", selectRow("Key context", "context", keyContexts.map((value) => [value, keyContextTitle(value)]), context)) +
      section("Playback", noteLengthRow(noteDuration)) +
      section("", resetMarkup(this.isConfirmingReset)) +
      `</div>`;
  }

  private syncValues = (): void => {
    if (!this.isConnected || !this._model) return;
    const { labelStyle, context, noteDuration } = this._model.settings;
    this.setValue("labelStyle", labelStyle);
    this.setValue("context", context);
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
    if (target.name === "labelStyle" && isDegreeLabelStyle(target.value)) {
      this._model?.updateSettings({ labelStyle: target.value });
    } else if (target.name === "context" && isKeyContext(target.value)) {
      this._model?.updateSettings({ context: target.value });
    } else if (target.name === "noteDuration") {
      this._model?.updateSettings({ noteDuration: Number(target.value) });
    }
  };

  private onClick = (event: Event): void => {
    const action = (event.target as Element).closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action === "reset") this.setConfirmingReset(true);
    if (action === "cancel-reset") this.setConfirmingReset(false);
    if (action === "confirm-reset") {
      this._model?.resetStatistics();
      this.setConfirmingReset(false);
    }
  };

  private setConfirmingReset(value: boolean): void {
    this.isConfirmingReset = value;
    this.render();
  }
}

function section(title: string, rows: string): string {
  const heading = title ? `<h2 class="section-title">${escapeHtml(title)}</h2>` : "";
  return `<section>${heading}<div class="group">${rows}</div></section>`;
}

function selectRow(title: string, name: string, options: (readonly [string, string])[], selected: string): string {
  const optionsMarkup = options
    .map(([value, text]) => `<option value="${value}"${value === selected ? " selected" : ""}>${escapeHtml(text)}</option>`)
    .join("");
  return `<label class="row"><span>${escapeHtml(title)}</span><select name="${name}">${optionsMarkup}</select></label>`;
}

function noteLengthRow(noteDuration: number): string {
  const { min, max, step } = noteDurationRange;
  return (
    `<label class="row"><span>Note length</span><span class="slider">` +
    `<input type="range" name="noteDuration" min="${min}" max="${max}" step="${step}" value="${noteDuration}">` +
    `<output>${noteDuration.toFixed(2)}</output></span></label>`
  );
}

function resetMarkup(isConfirming: boolean): string {
  if (!isConfirming) return `<button class="row destructive" data-action="reset">Reset Progress</button>`;
  return (
    `<div class="row confirm"><span>Reset all progress?</span><span class="confirm-actions">` +
    `<button data-action="cancel-reset">Cancel</button>` +
    `<button class="destructive" data-action="confirm-reset">Reset Progress</button></span></div>`
  );
}
