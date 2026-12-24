import {
  heardNotes,
  allKeys,
  builtInNoteSets,
  contextChoiceTitle,
  contextChoices,
  degreeLabel,
  isContextChoice,
  isCustomNoteSetID,
  keyName,
  keyboardPitches,
  maxDictationLength,
  minDictationLength,
  practiceKeyboardRange,
  questionCountOptions,
  solfege,
} from "../core";
import type {
  DegreeLabelStyle,
  IntroductionID,
  Key,
  NoteResult,
  NoteSet,
  PracticeSettings,
  PresetNote,
  ScaleDegree,
  SessionScore,
} from "../core";
import { changeEvent } from "../app/contracts";
import type { AppModelApi, PracticeSessionApi } from "../app/contracts";
import type { PracticeMode } from "../app/storage";
import {
  exerciseTypeIntroductions,
  minimumShownStreak,
  replayButtons,
  sessionProgressName,
  sessionProgressText,
  streakText,
  stretchExplanation,
} from "./explanations";
import { escapeHtml } from "./html";
import { lessonNumber, lessonTitle, levelCardMarkup, levelListMarkup, levelSummaryMarkup } from "./levelMarkup";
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
    const noteSet = session.lesson?.tones ?? model.noteSet;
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
      questionPartMarkup(session, exerciseLineMarkup(session) + introMarkup(model, session)) +
      replayRowMarkup(session, model.settings.playKeyArpeggio) +
      sessionProgressMarkup(session) +
      feedbackMarkup(session, model.settings.labelStyles) +
      questionPartMarkup(session, isOneNote(session) ? "" : answerEntryMarkup(session)) +
      `</section>`
    );
  }

  private onClick = (event: Event): void => {
    const button = (event.target as Element).closest<HTMLElement>("[data-action]");
    const action = button?.dataset.action;
    if (action === "mode") this.setMode(button!.dataset.mode as PracticeMode);
    if (action === "show-levels") this.showLevels(true);
    if (action === "hide-levels") this.showLevels(false);
    if (action === "select-course") this.selectCourse(button!.dataset.course!);
    if (action === "select-level") this.selectLevel(button!.dataset.level!);
    if (action === "got-it") this._model?.markExerciseTypeIntroduced(button!.dataset.type as IntroductionID);
    if (action === "play-slot") this._session?.playSlot(Number(button!.dataset.position));
    if (action === "start-level") this.startLevel(button!.dataset.level!);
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
    const target = event.target as HTMLSelectElement | HTMLInputElement;
    if (target.dataset.role === "noteSet") {
      this.chooseNoteSet(target.value);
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

  private selectCourse(id: string): void {
    this._model?.selectCourse(id);
    this.focusInPanel(`[data-course="${id}"]`);
  }

  private selectLevel(id: string): void {
    this.isShowingLevels = false;
    this._model?.selectLesson(id);
    this.render();
    this.focusInPanel("[data-action=start]");
  }

  private startLevel(id: string): void {
    this._model?.selectLesson(id);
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
  return session.melodySlots.length === 1;
}

function isFillIn(session: PracticeSessionApi): boolean {
  return session.melodySlots.some(({ given }) => given !== undefined);
}

function isInProgress(session: PracticeSessionApi): boolean {
  return session.hasStarted && !session.isFinished;
}

function settingsChange(role: string | undefined, value: string): Partial<PracticeSettings> | undefined {
  if (role === "practiceKey") return { practiceKey: value === "random" ? "random" : Number(value) };
  if (role === "notesPerQuestion") return { notesPerQuestion: Number(value) };
  if (role === "missingNotes") return { missingNotes: value === "all" ? null : Number(value) };
  if (role === "context" && isContextChoice(value)) return { context: value };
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

/**
 * Notes per question and the key's context. Every exercise is a melody for now; a second exercise type would bring
 * back an Exercise menu above them.
 */
function exerciseRows(model: AppModelApi): string {
  const { notesPerQuestion, missingNotes, context } = model.settings;
  const counts = Array.from({ length: maxDictationLength - minDictationLength + 1 }, (_, index) => String(minDictationLength + index));
  const options = optionsMarkup(counts.map((count) => [count, count] as const), String(notesPerQuestion));
  const contexts = optionsMarkup(contextChoices.map((choice) => [choice, contextChoiceTitle(choice)] as const), context);
  return (
    `<label class="row"><span>Notes per question</span><select data-role="notesPerQuestion">${options}</select></label>` +
    missingNotesRow(notesPerQuestion, missingNotes) +
    `<label class="row"><span>Key context</span><select data-role="context">${contexts}</select></label>`
  );
}

/**
 * From 2 notes per question, how many are missing: All, plain dictation, or fewer, with the rest named for the
 * learner.
 */
function missingNotesRow(notesPerQuestion: number, missingNotes: number | null): string {
  if (notesPerQuestion < 2) return "";
  const fewer = Array.from({ length: notesPerQuestion - 1 }, (_, index) => [String(index + 1), String(index + 1)] as const);
  const selected = missingNotes !== null && missingNotes < notesPerQuestion ? String(missingNotes) : "all";
  const options = optionsMarkup([["all", "All"] as const, ...fewer], selected);
  return `<label class="row"><span>Missing notes</span><select data-role="missingNotes">${options}</select></label>`;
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
  const { answered } = session.score;
  const complete = session.questionCount !== null && answered >= session.questionCount;
  const { result, detail } = scoreSummary(session.score);
  return (
    `<section class="card"><h2>${complete ? "Session complete" : "Session ended"}</h2>` +
    `<p class="result">${result}</p>` +
    (detail ? `<p class="score">${detail}</p>` : "") +
    levelSummaryMarkup(model, session.lesson, session.passedLessons, session.masteredExercises) +
    (session.sessionRecord ? sessionHistoryMarkup(model.sessionHistory, session.sessionRecord, model.settings.labelStyles) : "") +
    `<div class="controls">${summaryActionMarkup(model, session)}<button data-action="done">Done</button></div></section>`
  );
}

/** The session's headline and the line under it; once an item earned partial credit, the share of notes leads. */
function scoreSummary({ answered, correct, credit, accuracy, bestStreak }: SessionScore): { result: string; detail?: string } {
  if (accuracy === undefined) return { result: "No questions answered" };
  const percent = Math.round(accuracy * 100);
  const streak = `Best streak ${bestStreak}`;
  if (credit === correct) return { result: `${correct} of ${answered} correct (${percent}%)`, detail: streak };
  return { result: `${percent}% right`, detail: `${correct} of ${answered} fully right · ${streak}` };
}

/** Start the next suggested lesson once the session's lesson is passed, otherwise practise again. */
function summaryActionMarkup(model: AppModelApi, session: PracticeSessionApi): string {
  const next = model.suggestedLesson;
  const hasPassedLevel = session.lesson !== undefined && session.passedLessons.includes(session.lesson);
  if (!hasPassedLevel || !next) return `<button class="primary" data-action="restart">Practice Again</button>`;
  return (
    `<button class="primary" data-action="start-level" data-level="${escapeHtml(next.id)}">` +
    `Start Lesson ${lessonNumber(model.course, next)}</button>`
  );
}

/** The lesson's title on the path, which can't change mid-session; otherwise the note set picker. */
function headerMarkup(keyTitle: string, model: AppModelApi, session: PracticeSessionApi): string {
  const notes = session.lesson
    ? `<span class="header-level">${escapeHtml(lessonTitle(model.course, session.lesson))}</span>`
    : `<select data-role="noteSet" aria-label="Notes">${noteSetOptionsMarkup(model, false)}</select>`;
  return (
    `<div class="question-header"><h2>${escapeHtml(keyTitle)}</h2><div class="header-actions">` +
    notes +
    `<button class="secondary-button" data-action="end">End</button></div></div>`
  );
}

/**
 * A part of the panel that shows the question. While a new key is introduced it keeps its place but is hidden, so the
 * arpeggio isn't taken for the question's melody and nothing moves when the question appears.
 */
function questionPartMarkup(session: PracticeSessionApi, markup: string): string {
  return markup === "" ? "" : `<div class="question-part${session.isIntroducingKey ? " unrevealed" : ""}">${markup}</div>`;
}

/** On a lesson, what the current block's exercise asks, and a Stretch tag when it is a step above the learner's frontier. */
function exerciseLineMarkup(session: PracticeSessionApi): string {
  if (!session.lesson) return "";
  const stretch = session.isStretch
    ? ` <span class="stretch-tag" title="${stretchExplanation}">Stretch</span>` +
      `<span class="visually-hidden">, ${stretchExplanation.toLowerCase()}</span>`
    : "";
  return `<p class="exercise-line"><span class="exercise-instruction">${escapeHtml(session.instruction)}</span>${stretch}</p>`;
}

/** The first time the learner meets an exercise type, what it asks, until they dismiss it. */
function introMarkup(model: AppModelApi, session: PracticeSessionApi): string {
  const type: IntroductionID = isFillIn(session) ? "fillIn" : session.exerciseType;
  if (model.isExerciseTypeIntroduced(type)) return "";
  return (
    `<div class="type-intro" role="note"><p>${escapeHtml(exerciseTypeIntroductions[type])}</p>` +
    `<button class="secondary-button" data-action="got-it" data-type="${type}">Got it</button></div>`
  );
}

const replayIcon =
  `<svg class="replay-icon" viewBox="0 0 16 16" aria-hidden="true" focusable="false">` +
  `<path d="M3.5 9.5A4.75 4.75 0 1 0 5 4.4" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>` +
  `<path d="M5.6 1.6 5 4.4l2.8.6" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function replayButtonMarkup(action: string, { title, name }: { title: string; name: string }): string {
  return `<button class="replay-button" data-action="${action}" aria-label="${name}">${replayIcon}<span>${title}</span></button>`;
}

/** One row of compact replay buttons: the question's notes, the key, and the I chord when the arpeggio is on. */
function replayRowMarkup(session: PracticeSessionApi, playsArpeggio: boolean): string {
  return (
    `<div class="replay-row" role="group" aria-label="Replay">` +
    replayButtonMarkup("replay-note", isOneNote(session) ? replayButtons.note : replayButtons.melody) +
    replayButtonMarkup("replay-key", replayButtons.key) +
    (playsArpeggio ? replayButtonMarkup("replay-arpeggio", replayButtons.chord) : "") +
    `</div>`
  );
}

/**
 * A thin bar through the session, green for right answers and red for missed ones, with the numbers as its
 * spoken value; with no question limit, the question number instead. A streak shows once it is worth noticing.
 */
function sessionProgressMarkup(session: PracticeSessionApi): string {
  const { questionNumber, questionCount } = session;
  const { credit, answered, streak } = session.score;
  const valueText = sessionProgressText(questionNumber, questionCount, session.score);
  const percent = (count: number) => (questionCount ? Math.min(100, (count / questionCount) * 100) : 0);
  const progress =
    questionCount === null
      ? `<span class="progress-count" aria-label="${valueText}">Question ${questionNumber}</span>`
      : `<div class="progress-bar" role="progressbar" aria-label="${sessionProgressName}" aria-valuemin="0" ` +
        `aria-valuemax="${questionCount}" aria-valuenow="${answered}" aria-valuetext="${valueText}">` +
        `<span class="progress-correct" style="width:${percent(credit)}%"></span>` +
        `<span class="progress-missed" style="width:${percent(answered - credit)}%"></span></div>`;
  const streakBadge = streak >= minimumShownStreak ? `<span class="streak">${streakText(streak)}</span>` : "";
  return `<div class="session-progress">${progress}${streakBadge}</div>`;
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
  if (session.isIntroducingKey) return `<p class="feedback prompt">Listen to the new key</p>`;
  if (!session.isAnswered) {
    const prompt = isOneNote(session) ? "Which note was it?" : isFillIn(session) ? fillInPrompt(session) : "Play the notes in order";
    return `<p class="feedback prompt">${escapeHtml(prompt)}</p>`;
  }
  const { item } = session;
  const correct = session.answeredCorrectly;
  const detail = isOneNote(session)
    ? `The note was ${targetLabel(styles, item.expected[0].degree, item.key)}`
    : `The melody was ${heardNotes(item).map(({ degree }) => primaryLabel(styles, degree, item.key)).join(", ")}`;
  return (
    `<div class="feedback answer ${correct ? "correct" : "wrong"}" role="status">` +
    `<span class="icon" aria-hidden="true">${correct ? "✓" : "✗"}</span>` +
    `<div class="verdict"><strong>${correct ? "Correct" : wrongVerdict(session.noteResults)}</strong>` +
    `<span>${escapeHtml(detail)}</span></div>` +
    `<button class="primary" data-action="next">${nextLabel(session)}</button></div>`
  );
}

/** For a melody with some notes right, how many; in a filled-in melody, of the missing notes. */
function wrongVerdict(notes: readonly NoteResult[]): string {
  const right = notes.filter(({ correct }) => correct).length;
  return right === 0 || notes.length === 1 ? "Not quite" : `${right} of ${notes.length} right`;
}

function fillInPrompt(session: PracticeSessionApi): string {
  return `Play the melody, filling in the gap${session.item.expected.length === 1 ? "" : "s"}`;
}

/** Whether the learner plays this slot's note next, shown once the melody has been heard. */
function isTurn(session: PracticeSessionApi, position: number): boolean {
  return !session.isMelodyPlaying && session.waitingSlot === position;
}

/** The slot's state classes: sounding now, or the note the learner plays next. */
function slotStateClasses(session: PracticeSessionApi, position: number): string {
  return (session.playingSlot === position ? " playing" : "") + (isTurn(session, position) ? " waiting" : "");
}

/**
 * A note given in a melody with notes filled in: a muted button, named from the start, that plays the note when
 * tapped. Slots name notes by syllable alone, whatever the label styles, so they stay quick to read.
 */
function givenSlotMarkup(session: PracticeSessionApi, position: number, note: PresetNote): string {
  const number = position + 1;
  const name = solfege(note.degree);
  const hint = isTurn(session, position) ? ", your turn" : ", play it";
  const label = `Note ${number}: ${name}, given${session.isAnswered ? "" : hint}`;
  const played = session.waitingSlot !== undefined && position < session.waitingSlot ? " played" : "";
  return (
    `<li class="slot given${played}${slotStateClasses(session, position)}">` +
    `<button class="slot-button" data-action="play-slot" data-position="${position}" aria-label="${escapeHtml(label)}"><div class="slot-note">${escapeHtml(name)}</div></button></li>`
  );
}

function slotMarkup(session: PracticeSessionApi, position: number, index: number): string {
  const answered = session.answerSlots[index];
  const result: NoteResult | undefined = session.noteResults[index];
  const number = position + 1;
  const state = slotStateClasses(session, position);
  if (answered === undefined) {
    const waiting = isTurn(session, position) ? ", your turn" : "";
    return `<li class="slot empty${state}" aria-label="Note ${number}: empty${waiting}"></li>`;
  }
  const answeredName = solfege(answered);
  if (result === undefined) {
    return `<li class="slot filled${state}" aria-label="Note ${number}: ${escapeHtml(answeredName)}"><div class="slot-note">${escapeHtml(answeredName)}</div></li>`;
  }
  if (result.correct) {
    return (
      `<li class="slot correct${state}" aria-label="Note ${number}: ${escapeHtml(answeredName)}, correct">` +
      `<div class="slot-note">${escapeHtml(answeredName)}</div><span class="slot-mark" aria-hidden="true">✓</span></li>`
    );
  }
  const expectedName = solfege(result.expected);
  return (
    `<li class="slot wrong${state}" aria-label="Note ${number}: ${escapeHtml(answeredName)}, wrong, the note was ${escapeHtml(expectedName)}">` +
    `<div class="slot-note">${escapeHtml(answeredName)}</div><span class="slot-mark" aria-hidden="true">✗</span>` +
    `<div class="slot-correct" aria-hidden="true">${escapeHtml(expectedName)}</div></li>`
  );
}

/**
 * One slot per note of the melody, given notes included, lit as each sounds. There's no undo: each key press is part
 * of the answer.
 */
function answerEntryMarkup(session: PracticeSessionApi): string {
  const slots = session.melodySlots
    .map((slot, position) => (slot.given !== undefined ? givenSlotMarkup(session, position, slot.given) : slotMarkup(session, position, slot.blank)))
    .join("");
  return `<div class="answer-entry"><ol class="answer-slots" aria-label="Your answer">${slots}</ol></div>`;
}
