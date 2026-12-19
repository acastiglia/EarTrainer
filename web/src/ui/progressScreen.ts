import { allScaleDegrees, degreeLabel, recordAccuracy } from "../core";
import type { ScaleDegree } from "../core";
import { changeEvent } from "../app/contracts";
import type { AppModelApi } from "../app/contracts";
import { escapeHtml } from "./html";

const confusionLimit = 5;
const cMajor = 0;

export class ProgressScreen extends HTMLElement {
  private _model: AppModelApi | undefined;

  get model(): AppModelApi | undefined { return this._model; }
  set model(value: AppModelApi | undefined) {
    this._model?.removeEventListener(changeEvent, this.render);
    this._model = value;
    this._model?.addEventListener(changeEvent, this.render);
    this.render();
  }

  connectedCallback(): void {
    this.render();
  }

  private render = (): void => {
    if (!this.isConnected || !this._model) return;
    const model = this._model;
    const label = (degree: ScaleDegree) => escapeHtml(degreeLabel(model.settings.labelStyle, degree, cMajor));
    this.innerHTML = model.statistics.isEmpty
      ? emptyMarkup()
      : `<div class="readable">${accuracySection(model, label)}${confusionsSection(model, label)}</div>`;
  };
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
