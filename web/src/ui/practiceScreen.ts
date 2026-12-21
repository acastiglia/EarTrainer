import {
  allKeys,
  builtInNoteSets,
  degreeLabel,
  isCustomNoteSetID,
  keyName,
  keyboardPitches,
  maxDictationLength,
  minDictationLength,
  practiceExerciseTypes,
  practiceKeyboardRange,
  questionCountOptions,
} from "../core";
import type { DegreeLabelStyle, ExerciseTypeID, Key, NoteResult, NoteSet, PracticeSettings, ScaleDegree } from "../core";
import { changeEvent } from "../app/contracts";
import type { AppModelApi, PracticeSessionApi } from "../app/contracts";
import type { PracticeMode } from "../app/storage";
import { escapeHtml } from "./html";
import { courseNumber, courseTitle, levelCardMarkup, levelListMarkup, levelSummaryMarkup } from "./levelMarkup";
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
  private isShowingLevels = false;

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
    if (!session.hasStarted) return this.isShowingLevels ? levelListMarkup(model) : startMarkup(model);
    if (session.isFinished) return summaryMarkup(model, session);
    return this.questionPanelMarkup(model, session);
  }

  private updateKeyboard(model: AppModelApi, session: PracticeSessionApi): void {
    this.keyboard.key = session.item.key;
    const noteSet = session.course?.tones ?? model.noteSet;
    const range = keyboardPitches(practiceKeyboardRange(model.settings.keyboardRange, noteSet), session.item.key);
    this.keyboard.range = range;
    this.keyboard.style.setProperty("--white-keys", String(whitePitches(range).length));
    this.keyboard.labelStyles = model.settings.labelStyles;
    this.keyboard.activeDegrees = model.settings.dimUnusedKeys ? new Set(noteSet.degrees) : undefined;
    this.keyboard.litPitches = session.litPitches;
    this.keyboard.answeredPitch = session.answeredPitch;
    this.keyboard.answeredCorrectly = session.answeredCorrectly;
  }

  private questionPanelMarkup(model: AppModelApi, session: PracticeSessionApi): string {
    return (
      `<section class="question-panel">` +
      headerMarkup(keyName(session.item.key), model, session) +
      exerciseLineMarkup(session) +
      introMarkup(model, session) +
      `<div class="controls"><button data-action="replay-note">${isDictation(session) ? "Replay Melody" : "Replay Note"}</button>` +
      `<button data-action="replay-key">Replay Key</button>` +
      (model.settings.playKeyArpeggio ? `<button data-action="replay-arpeggio">Replay Arpeggio</button>` : "") +
      `</div>` +
      scoreMarkup(session) +
      feedbackMarkup(session, model.settings.labelStyles) +
      (isOneNote(session) ? "" : answerEntryMarkup(session, model.settings.labelStyles)) +
      `</section>`
    );
  }

  private onClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLElement>("[data-action]");
    const action = button?.dataset.action;
    if (action === "mode") this.setMode(button!.dataset.mode as PracticeMode);
    if (action === "show-levels") this.showLevels(true);
    if (action === "hide-levels") this.showLevels(false);
    if (action === "select-curriculum") this.selectCurriculum(button!.dataset.curriculum!);
    if (action === "select-level") this.selectLevel(button!.dataset.level!);
    if (action === "got-it") this._model?.markExerciseTypeIntroduced(button!.dataset.type as ExerciseTypeID);
    if (action === "start-level") this.startLevel(button!.dataset.level!);
    if (action === "start") void this.start(false);
    if (action === "restart") void this.start(true);
    if (action === "done") this._session?.reset();
    if (action === "end") this._session?.end();
    if (action === "delete-last") this._session?.deleteLast();
    if (action === "replay-note") this._session?.replayNote();
    if (action === "replay-key") this._session?.replayContext();
    if (action === "replay-arpeggio") this._session?.replayArpeggio();
    if (action === "next") this._session?.next();
    if (action === "edit-note-set") this.editor.open(this._model?.noteSet);
  };

  private onChange = (event: Event): void => {
    const target = event.target as HTMLSelectElement | HTMLInputElement;
    if (target.dataset.role === "noteSet") {
      this.chooseNoteSet(target.value);
      return;
    }
    if (target.dataset.role === "dictationStartOnDo") {
      this._model?.updateSettings({ dictationStartOnDo: (target as HTMLInputElement).checked });
      return;
    }
    const changes = settingsChange(target.dataset.role, target.value);
    if (changes) this._model?.updateSettings(changes);
  };

  private setMode(mode: PracticeMode): void {
    this._model?.setPracticeMode(mode);
    this.focusInPanel(`[data-mode="${mode}"]`);
  }

  private showLevels(isShowing: boolean): void {
    this.isShowingLevels = isShowing;
    this.render();
    this.focusInPanel(isShowing ? "[data-action=hide-levels]" : "[data-action=show-levels]");
  }

  private selectCurriculum(id: string): void {
    this._model?.selectCurriculum(id);
    this.focusInPanel(`[data-curriculum="${id}"]`);
  }

  private selectLevel(id: string): void {
    this.isShowingLevels = false;
    this._model?.selectCourse(id);
    this.render();
    this.focusInPanel("[data-action=start]");
  }

  private startLevel(id: string): void {
    this._model?.selectCourse(id);
    void this.start(true);
  }

  private focusInPanel(selector: string): void {
    this.panel.querySelector<HTMLElement>(selector)?.focus();
  }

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
    } else if (event.key === "Backspace") {
      session.deleteLast();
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

function isOneNote(session: PracticeSessionApi): boolean {
  return session.item.expected.length === 1;
}

function isDictation(session: PracticeSessionApi): boolean {
  return session.exerciseType === "dictation";
}

function isInProgress(session: PracticeSessionApi): boolean {
  return session.hasStarted && !session.isFinished;
}

function settingsChange(role: string | undefined, value: string): Partial<PracticeSettings> | undefined {
  if (role === "practiceKey") return { practiceKey: value === "random" ? "random" : Number(value) };
  if (role === "exerciseType") return { exerciseType: value === "dictation" ? "dictation" : "identify" };
  if (role === "dictationLength") return { dictationLength: Number(value) };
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

function startOption(title: string, role: string, options: (readonly [string, string])[], selected: string): string {
  return (
    `<label class="start-option"><span>${escapeHtml(title)}</span>` +
    `<select data-role="${role}">${optionsMarkup(options, selected)}</select></label>`
  );
}

const practiceModes: readonly { mode: PracticeMode; title: string }[] = [
  { mode: "path", title: "Path" },
  { mode: "free", title: "Free practice" },
];

function modeSwitchMarkup(selected: PracticeMode): string {
  const buttons = practiceModes
    .map(({ mode, title }) => `<button data-action="mode" data-mode="${mode}" aria-pressed="${mode === selected}">${title}</button>`)
    .join("");
  return `<div class="mode-switch" role="group" aria-label="Practice mode">${buttons}</div>`;
}

function exerciseRows(model: AppModelApi): string {
  const { exerciseType, dictationLength, dictationStartOnDo } = model.settings;
  const exerciseOptions = practiceExerciseTypes.map(({ value, title }) => [value, title] as const);
  const lengths = Array.from({ length: maxDictationLength - minDictationLength + 1 }, (_, index) => String(minDictationLength + index));
  const melodyOptions =
    `<div class="row start-options">` +
    startOption("Length", "dictationLength", lengths.map((length) => [length, length] as const), String(dictationLength)) +
    `<label class="start-option"><span>Start on do</span>` +
    `<input type="checkbox" data-role="dictationStartOnDo"${dictationStartOnDo ? " checked" : ""}></label></div>`;
  return (
    `<div class="row"><span>Exercise</span>` +
    `<select data-role="exerciseType" aria-label="Exercise">${optionsMarkup(exerciseOptions, exerciseType)}</select></div>` +
    (exerciseType === "dictation" ? melodyOptions : "")
  );
}

function startMarkup(model: AppModelApi): string {
  const { practiceKey, questionCount } = model.settings;
  const keyOptions = [["random", "Random"] as const, ...allKeys.map((key) => [String(key), keyName(key)] as const)];
  const countOptions = questionCountOptions.map(({ value, title }) => [String(value ?? "unlimited"), title] as const);
  const isOnPath = model.practiceMode === "path";
  return (
    `<section class="card start-card"><h2 class="visually-hidden">Practice</h2>` +
    modeSwitchMarkup(model.practiceMode) +
    `<div class="start-body">` +
    (isOnPath ? levelCardMarkup(model) : "") +
    `<div class="group">` +
    (isOnPath ? "" : noteSetRow(model) + exerciseRows(model)) +
    `<div class="row start-options">` +
    startOption("Key", "practiceKey", keyOptions, String(practiceKey)) +
    startOption("Questions", "questionCount", countOptions, String(questionCount ?? "unlimited")) +
    `</div></div><button class="start-button" data-action="start">Start</button>` +
    `</div></section>`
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
    levelSummaryMarkup(model, session.course, session.passedCourses, session.masteredExercises) +
    (session.sessionRecord ? sessionHistoryMarkup(model.sessionHistory, session.sessionRecord, model.settings.labelStyles) : "") +
    `<div class="controls">${summaryActionMarkup(model, session)}<button data-action="done">Done</button></div></section>`
  );
}

/** Start the next suggested course once the session's course is passed, otherwise practise again. */
function summaryActionMarkup(model: AppModelApi, session: PracticeSessionApi): string {
  const next = model.suggestedCourse;
  const hasPassedLevel = session.course !== undefined && session.passedCourses.includes(session.course);
  if (!hasPassedLevel || !next) return `<button class="primary" data-action="restart">Practice Again</button>`;
  return (
    `<button class="primary" data-action="start-level" data-level="${escapeHtml(next.id)}">` +
    `Start Course ${courseNumber(model.curriculum, next)}</button>`
  );
}

/** The course's title on the path, which can't change mid-session; otherwise the note set picker. */
function headerMarkup(keyTitle: string, model: AppModelApi, session: PracticeSessionApi): string {
  const notes = session.course
    ? `<span class="header-level">${escapeHtml(courseTitle(model.curriculum, session.course))}</span>`
    : `<select data-role="noteSet" aria-label="Notes">${noteSetOptionsMarkup(model, false)}</select>`;
  return (
    `<div class="question-header"><h2>${escapeHtml(keyTitle)}</h2><div class="header-actions">` +
    notes +
    `<button class="secondary-button" data-action="end">End</button></div></div>`
  );
}

/** On a course, what the current block's exercise asks, and a Stretch tag when it is a step above the learner's frontier. */
function exerciseLineMarkup(session: PracticeSessionApi): string {
  if (!session.course) return "";
  const stretch = session.isStretch
    ? ` <span class="stretch-tag" title="Harder than your current exercise">Stretch</span>` +
      `<span class="visually-hidden">, harder than your current exercise</span>`
    : "";
  return `<p class="exercise-line"><span class="exercise-instruction">${escapeHtml(session.instruction)}</span>${stretch}</p>`;
}

/** The first time the learner meets an exercise type, what it asks, until they dismiss it. */
const typeIntroductions: Record<ExerciseTypeID, string> = {
  identify: "You'll hear the key, then one note. Play the note you heard.",
  dictation: "You'll hear the key, then a short melody. Play its notes in order; ⌫ clears the last one.",
};

function introMarkup(model: AppModelApi, session: PracticeSessionApi): string {
  const type = session.exerciseType;
  if (model.isExerciseTypeIntroduced(type)) return "";
  return (
    `<div class="type-intro" role="note"><p>${escapeHtml(typeIntroductions[type])}</p>` +
    `<button class="secondary-button" data-action="got-it" data-type="${type}">Got it</button></div>`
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

function labelLines(styles: readonly DegreeLabelStyle[], degree: ScaleDegree, key: Key): string[] {
  return (styles.length === 0 ? (["solfege"] as const) : styles).map((style) => degreeLabel(style, degree, key));
}

function primaryLabel(styles: readonly DegreeLabelStyle[], degree: ScaleDegree, key: Key): string {
  return labelLines(styles, degree, key)[0];
}

function feedbackMarkup(session: PracticeSessionApi, styles: readonly DegreeLabelStyle[]): string {
  if (!session.isAnswered) {
    const prompt = isOneNote(session) ? "Which note was it?" : session.course ? "Play the notes in order" : session.instruction;
    return `<p class="feedback prompt">${escapeHtml(prompt)}</p>`;
  }
  const { item } = session;
  const correct = session.answeredCorrectly;
  const detail = isOneNote(session)
    ? `The note was ${targetLabel(styles, item.expected[0].degree, item.key)}`
    : `The melody was ${item.expected.map(({ degree }) => primaryLabel(styles, degree, item.key)).join(", ")}`;
  return (
    `<div class="feedback answer ${correct ? "correct" : "wrong"}" role="status">` +
    `<span class="icon" aria-hidden="true">${correct ? "✓" : "✗"}</span>` +
    `<div class="verdict"><strong>${correct ? "Correct" : "Not quite"}</strong>` +
    `<span>${escapeHtml(detail)}</span></div>` +
    `<button class="primary" data-action="next">${nextLabel(session)}</button></div>`
  );
}

function slotMarkup(session: PracticeSessionApi, index: number, styles: readonly DegreeLabelStyle[]): string {
  const { item } = session;
  const answered = session.answerSlots[index];
  const result: NoteResult | undefined = session.noteResults[index];
  const labels = (degree: ScaleDegree) => labelLines(styles, degree, item.key).map((label) => `<span>${escapeHtml(label)}</span>`).join("");
  const number = index + 1;
  if (answered === undefined) return `<li class="slot empty" aria-label="Note ${number}: empty"></li>`;
  const answeredName = labelLines(styles, answered, item.key).join(", ");
  if (result === undefined) {
    return `<li class="slot filled" aria-label="Note ${number}: ${escapeHtml(answeredName)}"><div class="slot-note">${labels(answered)}</div></li>`;
  }
  if (result.correct) {
    return (
      `<li class="slot correct" aria-label="Note ${number}: ${escapeHtml(answeredName)}, correct">` +
      `<div class="slot-note">${labels(answered)}</div><span class="slot-mark" aria-hidden="true">✓</span></li>`
    );
  }
  const expectedName = labelLines(styles, result.expected, item.key).join(", ");
  return (
    `<li class="slot wrong" aria-label="Note ${number}: ${escapeHtml(answeredName)}, wrong, the note was ${escapeHtml(expectedName)}">` +
    `<div class="slot-note">${labels(answered)}</div><span class="slot-mark" aria-hidden="true">✗</span>` +
    `<div class="slot-correct" aria-hidden="true">${labels(result.expected)}</div></li>`
  );
}

/** One slot per note of the melody, and the button that clears the last one filled. */
function answerEntryMarkup(session: PracticeSessionApi, styles: readonly DegreeLabelStyle[]): string {
  const slots = session.item.expected.map((_, index) => slotMarkup(session, index, styles)).join("");
  const canDelete = !session.isAnswered && session.answerSlots.some((slot) => slot !== undefined);
  return (
    `<div class="answer-entry"><ol class="answer-slots" aria-label="Your answer">${slots}</ol>` +
    `<button class="delete-button" data-action="delete-last" aria-label="Delete last note"${canDelete ? "" : " disabled"}>⌫</button></div>`
  );
}
