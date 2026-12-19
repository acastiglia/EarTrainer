import { allScaleDegrees, degreeLabel, recordAccuracy } from "../core";
import type { DegreeLabelStyle, ScaleDegree } from "../core";
import { changeEvent } from "../app/contracts";
import type { AppModelApi } from "../app/contracts";
import { escapeHtml } from "./html";

const confusionLimit = 5;
const cMajor = 0;

export class ProgressScreen extends HTMLElement {
  private _model: AppModelApi | undefined;
  private isConfirmingReset = false;

  get model(): AppModelApi | undefined { return this._model; }
  set model(value: AppModelApi | undefined) {
    this._model?.removeEventListener(changeEvent, this.render);
    this._model = value;
    this._model?.addEventListener(changeEvent, this.render);
    this.render();
  }

  connectedCallback(): void {
    this.addEventListener("click", this.onClick);
    this.render();
  }

  disconnectedCallback(): void {
    this.removeEventListener("click", this.onClick);
  }

  private render = (): void => {
    if (!this.isConnected || !this._model) return;
    const model = this._model;
    const label = (degree: ScaleDegree) => escapeHtml(degreeLabel(progressLabelStyle(model.settings.labelStyles), degree, cMajor));
    this.innerHTML = model.statistics.isEmpty
      ? emptyMarkup()
      : `<div class="readable">${accuracySection(model, label)}${confusionsSection(model, label)}` +
        `<section><div class="group">${resetMarkup(this.isConfirmingReset)}</div></section></div>`;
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

function progressLabelStyle(styles: readonly DegreeLabelStyle[]): DegreeLabelStyle {
  return styles.find((style) => style !== "noteName") ?? "solfege";
}

function resetMarkup(isConfirming: boolean): string {
  if (!isConfirming) return `<button class="row destructive" data-action="reset">Reset Progress</button>`;
  return (
    `<div class="row confirm"><span>Reset all progress?</span><span class="confirm-actions">` +
    `<button data-action="cancel-reset">Cancel</button>` +
    `<button class="destructive" data-action="confirm-reset">Reset Progress</button></span></div>`
  );
}

function emptyMarkup(): string {
  return (
    `<div class="empty-state"><h2>No answers yet</h2>` +
    `<p>Your accuracy for each scale degree will appear here.</p></div>`
  );
}

function accuracySection(model: AppModelApi, label: (degree: ScaleDegree) => string): string {
  const rows = allScaleDegrees.map((degree) => accuracyRow(label(degree), model.statistics.recordFor(degree))).join("");
  return `<section><h2 class="section-title">Accuracy by degree</h2><ul class="group">${rows}</ul></section>`;
}

function accuracyRow(label: string, record: ReturnType<AppModelApi["statistics"]["recordFor"]>): string {
  const accuracy = recordAccuracy(record);
  if (accuracy === undefined) return `<li class="row degree-row"><span>${label}</span><span class="secondary">–</span></li>`;
  const level = accuracy >= 0.8 ? "good" : accuracy >= 0.5 ? "fair" : "poor";
  return (
    `<li class="row degree-row"><span>${label}</span>` +
    `<span class="bar ${level}"><span style="width:${Math.round(accuracy * 100)}%"></span></span>` +
    `<span class="secondary count">${record.correct}/${record.attempts}</span></li>`
  );
}

function confusionsSection(model: AppModelApi, label: (degree: ScaleDegree) => string): string {
  const confusions = model.statistics.mostCommonConfusions(confusionLimit);
  if (confusions.length === 0) return "";
  const rows = confusions
    .map(
      ({ expected, answered, count }) =>
        `<li class="row confusion-row"><span>You hear ${label(expected)} as ${label(answered)}</span>` +
        `<span class="secondary count">${count}×</span></li>`,
    )
    .join("");
  return `<section><h2 class="section-title">Most common mix-ups</h2><ul class="group">${rows}</ul></section>`;
}
