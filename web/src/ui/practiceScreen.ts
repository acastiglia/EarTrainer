import { allKeys, builtInNoteSets, degreeLabel, keyName, keyboardPitches, questionCountOptions } from "../core";
import type { DegreeLabelStyle, Key, NoteSet, PracticeSettings, ScaleDegree } from "../core";
import { changeEvent } from "../app/contracts";
import type { AppModelApi, PracticeSessionApi } from "../app/contracts";
import { isCustomNoteSetID, practiceKeyboardRange } from "../app/customNoteSets";
import { escapeHtml } from "./html";
import type { NoteSetEditor } from "./noteSetEditor";
import { sessionHistoryMarkup } from "./sessionSummary";
import type { KeyPressDetail, PianoKeyboard } from "./pianoKeyboard";
import { whitePitches } from "./pianoLayout";
import { typingPitch } from "./typingKeyboard";

const formControls = new Set(["INPUT", "SELECT", "TEXTAREA"]);
const newNoteSetValue = "new";

export class PracticeScreen extends HTMLElement {
  private _model: AppModelApi | undefined;
  private _session: PracticeSessionApi | undefined;
  private panel = document.createElement("div");
  private keyboard = document.createElement("piano-keyboard") as PianoKeyboard;
  private editor = document.createElement("note-set-editor") as NoteSetEditor;
  private isStarting = false;

  get model(): AppModelApi | undefined { return this._model; }
  set model(value: AppModelApi | undefined) {
    this._model?.removeEventListener(changeEvent, this.render);
    this._model = value;
    this._model?.addEventListener(changeEvent, this.render);
    this.editor.model = value;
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
    this.append(this.panel, this.keyboard, this.editor);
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
    const session = this._session;
    const inProgress = isInProgress(session);
    this.keyboard.hidden = !inProgress;
    this.panel.innerHTML = this.panelMarkup(this._model, session);
    if (inProgress) this.updateKeyboard(this._model, session);
  };

  private panelMarkup(model: AppModelApi, session: PracticeSessionApi): string {
    if (!session.hasStarted) return startMarkup(model);
    if (session.isFinished) return summaryMarkup(model, session);
    return this.questionPanelMarkup(model, session);
  }

  private updateKeyboard(model: AppModelApi, session: PracticeSessionApi): void {
    this.keyboard.key = session.question.key;
    const range = keyboardPitches(practiceKeyboardRange(model.settings.keyboardRange, model.noteSet), session.question.key);
    this.keyboard.range = range;
    this.keyboard.style.setProperty("--white-keys", String(whitePitches(range).length));
    this.keyboard.labelStyles = model.settings.labelStyles;
    this.keyboard.activeDegrees = model.settings.dimUnusedKeys ? new Set(model.noteSet.degrees) : undefined;
    this.keyboard.litPitches = session.litPitches;
    this.keyboard.answeredPitch = session.answeredPitch;
    this.keyboard.answeredCorrectly = session.answeredCorrectly;
  }

  private questionPanelMarkup(model: AppModelApi, session: PracticeSessionApi): string {
    return (
      `<section class="question-panel">` +
      headerMarkup(keyName(session.question.key), model) +
      `<div class="controls"><button data-action="replay-note">Replay Note</button>` +
      `<button data-action="replay-key">Replay Key</button>` +
      (model.settings.playKeyArpeggio ? `<button data-action="replay-arpeggio">Replay Arpeggio</button>` : "") +
      `</div>` +
      scoreMarkup(session) +
      feedbackMarkup(session, targetLabel(model.settings.labelStyles, session.question.degree, session.question.key)) +
      `</section>`
    );
  }

  private onClick = (event: Event): void => {
    const action = (event.target as Element).closest<HTMLElement>("[data-action]")?.dataset.action;
    if (action === "start") void this.start(false);
    if (action === "restart") void this.start(true);
    if (action === "done") this._session?.reset();
    if (action === "end") this._session?.end();
    if (action === "replay-note") this._session?.replayNote();
    if (action === "replay-key") this._session?.replayContext();
    if (action === "replay-arpeggio") this._session?.replayArpeggio();
    if (action === "next") this._session?.next();
    if (action === "edit-note-set") this.editor.open(this._model?.noteSet);
  };

  private onChange = (event: Event): void => {
    const target = event.target as HTMLSelectElement;
    if (target.dataset.role === "noteSet") {
      this.chooseNoteSet(target.value);
      return;
    }
    const changes = settingsChange(target.dataset.role, target.value);
    if (changes) this._model?.updateSettings(changes);
  };

  private chooseNoteSet(value: string): void {
    if (!this._model) return;
    if (value === newNoteSetValue) {
      this.render();
      this.editor.open();
      return;
    }
    const isKnown = allNoteSets(this._model).some(({ id }) => id === value);
    if (isKnown) this._model.updateSettings({ noteSetID: value });
  }

  private onKeyPress = (event: Event): void => {
    if (!this._session || !isInProgress(this._session)) return;
    this._session.answer((event as CustomEvent<KeyPressDetail>).detail.pitch);
  };

  private async start(restart: boolean): Promise<void> {
    if (!this._model || !this._session || this.isStarting) return;
    this.isStarting = true;
    try {
      await this._model.player.unlock();
      if (restart) this._session.reset();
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
    } else if (event.key === "Escape") {
      session.end();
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
    if (!this._session || !isInProgress(this._session) || this.closest("[hidden]")) return false;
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

function isInProgress(session: PracticeSessionApi): boolean {
  return session.hasStarted && !session.isFinished;
}

function settingsChange(role: string | undefined, value: string): Partial<PracticeSettings> | undefined {
  if (role === "practiceKey") return { practiceKey: value === "random" ? "random" : Number(value) };
  if (role === "questionCount") return { questionCount: value === "unlimited" ? null : Number(value) };
  return undefined;
}

function optionsMarkup(options: (readonly [string, string])[], selected: string): string {
  return options
    .map(([value, text]) => `<option value="${value}"${value === selected ? " selected" : ""}>${escapeHtml(text)}</option>`)
    .join("");
}

function allNoteSets(model: AppModelApi): readonly NoteSet[] {
  return [...builtInNoteSets, ...model.customNoteSets];
}

function noteSetGroupMarkup(label: string, noteSets: readonly NoteSet[], selected: string): string {
  if (noteSets.length === 0) return "";
  const options = noteSets.map(({ id, title }) => [id, title] as const);
  return `<optgroup label="${escapeHtml(label)}">${optionsMarkup(options, selected)}</optgroup>`;
}

/** Built-in sets, then the learner's own, then, on the start card, an option to make a new one. */
function noteSetOptionsMarkup(model: AppModelApi, offersNew: boolean): string {
  const selected = model.noteSet.id;
  return (
    noteSetGroupMarkup("Built-in", builtInNoteSets, selected) +
    noteSetGroupMarkup("My Note Sets", model.customNoteSets, selected) +
    (offersNew ? `<option value="${newNoteSetValue}">New Note Set…</option>` : "")
  );
}

function noteSetRow(model: AppModelApi): string {
  const editButton = isCustomNoteSetID(model.noteSet.id)
    ? `<button class="secondary-button" data-action="edit-note-set" aria-label="Edit note set">Edit</button>`
    : "";
  return (
    `<div class="row"><span>Notes</span><span class="note-set-picker">` +
    `<select data-role="noteSet" aria-label="Notes">${noteSetOptionsMarkup(model, true)}</select>` +
    `${editButton}</span></div>`
  );
}

function startRow(title: string, role: string, options: (readonly [string, string])[], selected: string): string {
  return (
    `<label class="row"><span>${escapeHtml(title)}</span>` +
    `<select data-role="${role}">${optionsMarkup(options, selected)}</select></label>`
  );
}

function startMarkup(model: AppModelApi): string {
  const { practiceKey, questionCount } = model.settings;
  const keyOptions = [["random", "Random"] as const, ...allKeys.map((key) => [String(key), keyName(key)] as const)];
  const countOptions = questionCountOptions.map(({ value, title }) => [String(value ?? "unlimited"), title] as const);
  return (
    `<section class="card"><h2>Practice</h2><div class="group">` +
    startRow("Key", "practiceKey", keyOptions, String(practiceKey)) +
    noteSetRow(model) +
    startRow("Questions", "questionCount", countOptions, String(questionCount ?? "unlimited")) +
    `</div><button class="start-button" data-action="start">Start</button></section>`
  );
}

function summaryMarkup(model: AppModelApi, session: PracticeSessionApi): string {
  const { answered, correct, accuracy, bestStreak } = session.score;
  const complete = session.questionCount !== null && answered >= session.questionCount;
  const result =
    accuracy === undefined
      ? "No questions answered"
      : `${correct} of ${answered} correct (${Math.round(accuracy * 100)}%)`;
  return (
    `<section class="card"><h2>${complete ? "Session complete" : "Session ended"}</h2>` +
    `<p class="result">${result}</p>` +
    (answered > 0 ? `<p class="score">Best streak ${bestStreak}</p>` : "") +
    (session.sessionRecord ? sessionHistoryMarkup(model.sessionHistory, session.sessionRecord, model.settings.labelStyles) : "") +
    `<div class="controls"><button class="primary" data-action="restart">Practice Again</button>` +
    `<button data-action="done">Done</button></div></section>`
  );
}

function headerMarkup(keyTitle: string, model: AppModelApi): string {
  return (
    `<div class="question-header"><h2>${escapeHtml(keyTitle)}</h2><div class="header-actions">` +
    `<select data-role="noteSet" aria-label="Notes">${noteSetOptionsMarkup(model, false)}</select>` +
    `<button class="secondary-button" data-action="end">End</button></div></div>`
  );
}

function progressText({ questionNumber, questionCount }: PracticeSessionApi): string {
  return questionCount === null ? `Question ${questionNumber}` : `Question ${questionNumber} of ${questionCount}`;
}

function scoreMarkup(session: PracticeSessionApi): string {
  const { correct, answered, streak } = session.score;
  return (
    `<p class="score"><span>${progressText(session)}</span>` +
    `<span>${correct}/${answered} correct</span><span>Streak ${streak}</span></p>`
  );
}

function nextLabel({ questionNumber, questionCount }: PracticeSessionApi): string {
  return questionNumber === questionCount ? "Finish" : "Next";
}

function feedbackMarkup(session: PracticeSessionApi, targetLabel: string): string {
  if (!session.isAnswered) return `<p class="feedback prompt">Which note was it?</p>`;
  const correct = session.answeredCorrectly;
  return (
    `<div class="feedback answer ${correct ? "correct" : "wrong"}">` +
    `<span class="icon" aria-hidden="true">${correct ? "✓" : "✗"}</span>` +
    `<div class="verdict"><strong>${correct ? "Correct" : "Not quite"}</strong>` +
    `<span>The note was ${escapeHtml(targetLabel)}</span></div>` +
    `<button class="primary" data-action="next">${nextLabel(session)}</button></div>`
  );
}
