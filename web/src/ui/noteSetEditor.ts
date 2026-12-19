import { allScaleDegrees, diatonicDegrees, makeNoteSet, solfege, systemRandomSource } from "../core";
import type { NoteSet, PresetNote, RandomSource, ScaleDegree } from "../core";
import { defaultNoteSetTitle, newNoteSetID, noteSetPreviewEvents } from "../app/customNoteSets";
import type { AppModelApi } from "../app/contracts";
import { escapeHtml } from "./html";
import { blackKeyWidthRatio, blackKeyX, blackPitches, whitePitches } from "./pianoLayout";

const twoOctavesFromC = { lowest: 60, highest: 83 };
const whiteKeyPercent = 100 / whitePitches(twoOctavesFromC).length;

const startingPoints: readonly { title: string; degrees: readonly ScaleDegree[] }[] = [
  { title: "Triad", degrees: [0, 4, 7] },
  { title: "Pentatonic", degrees: [0, 2, 4, 7, 9] },
  { title: "Major scale", degrees: diatonicDegrees },
  { title: "All 12", degrees: allScaleDegrees },
  { title: "Clear", degrees: [] },
];

export const invalidNoteSetMessage = "Choose at least two different degrees";

const noteID = ({ degree, octave }: PresetNote): string => `${degree}.${octave}`;

function noteOf(pitch: number): PresetNote {
  const semitones = pitch - twoOctavesFromC.lowest;
  return { degree: (semitones % 12) as ScaleDegree, octave: Math.floor(semitones / 12) };
}

/** A sheet for making or changing one of the learner's note sets by toggling keys. */
export class NoteSetEditor extends HTMLElement {
  model: AppModelApi | undefined;
  random: RandomSource = systemRandomSource;
  randomUUID: () => string = () => crypto.randomUUID();

  private dialog = document.createElement("dialog");
  private editing: NoteSet | undefined;
  private selected = new Map<string, PresetNote>();
  private isNameEdited = false;
  private isConfirmingDelete = false;

  connectedCallback(): void {
    this.dialog.className = "sheet";
    this.dialog.setAttribute("aria-labelledby", "note-set-editor-title");
    this.dialog.addEventListener("click", this.onClick);
    this.dialog.addEventListener("input", this.onInput);
    this.dialog.addEventListener("close", this.onClose);
    this.append(this.dialog);
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  /** Opens the editor on an existing custom set, or on an empty new one. */
  open(noteSet?: NoteSet): void {
    this.editing = noteSet;
    this.selected = new Map((noteSet?.notes ?? []).map((note) => [noteID(note), note]));
    this.isNameEdited = noteSet !== undefined && noteSet.title !== defaultNoteSetTitle(noteSet.notes);
    this.isConfirmingDelete = false;
    this.dialog.innerHTML = this.markup(noteSet);
    this.nameInput.value = noteSet?.title ?? "";
    this.update();
    this.renderDeleteGroup();
    if (!this.dialog.open) this.dialog.showModal();
  }

  close(): void {
    this.dialog.close();
  }

  private get notes(): PresetNote[] {
    return [...this.selected.values()];
  }

  private get nameInput(): HTMLInputElement {
    return this.dialog.querySelector<HTMLInputElement>("[name=title]")!;
  }

  private markup(noteSet: NoteSet | undefined): string {
    return (
      `<header class="sheet-header"><button type="button" data-action="cancel">Cancel</button>` +
      `<h2 id="note-set-editor-title">${noteSet ? "Edit Note Set" : "New Note Set"}</h2>` +
      `<button type="button" class="primary" data-action="save" aria-describedby="note-set-validity">Save</button></header>` +
      `<div class="sheet-body">` +
      `<div class="group"><label class="row"><span>Name</span>` +
      `<input name="title" autocomplete="off" placeholder="Named after its notes"></label></div>` +
      `<div class="editor-keyboard-scroll"><div class="editor-keyboard" role="group" aria-label="Notes">` +
      whitePitches(twoOctavesFromC).map((pitch, index) => keyMarkup(pitch, index * whiteKeyPercent, whiteKeyPercent, false)).join("") +
      blackPitches(twoOctavesFromC)
        .map((pitch) => keyMarkup(pitch, blackKeyX(pitch, whiteKeyPercent, twoOctavesFromC), whiteKeyPercent * blackKeyWidthRatio, true))
        .join("") +
      `</div></div>` +
      `<div class="start-from" role="group" aria-labelledby="note-set-start-from"><span id="note-set-start-from">Start from</span>` +
      startingPoints.map(({ title }, index) => `<button type="button" class="chip" data-start-from="${index}">${escapeHtml(title)}</button>`).join("") +
      `</div>` +
      `<p class="note-count" aria-live="polite"></p>` +
      `<p class="validity" id="note-set-validity"></p>` +
      `<div class="controls"><button type="button" data-action="hear">Hear It</button></div>` +
      (noteSet ? `<div class="group delete-group"></div>` : "") +
      `</div>`
    );
  }

  private update(): void {
    const notes = this.notes;
    for (const key of this.dialog.querySelectorAll<HTMLElement>("[data-note]")) {
      key.setAttribute("aria-pressed", String(this.selected.has(key.dataset.note!)));
    }
    if (!this.isNameEdited) this.nameInput.value = defaultNoteSetTitle(notes);
    const degreeCount = new Set(notes.map(({ degree }) => degree)).size;
    this.dialog.querySelector(".note-count")!.textContent = `${counted(notes.length, "note")} · ${counted(degreeCount, "degree")}`;
    const isValid = makeNoteSet("", "", notes) !== undefined;
    this.dialog.querySelector(".validity")!.textContent = isValid ? "" : invalidNoteSetMessage;
    this.button("save").disabled = !isValid;
    this.button("hear").disabled = notes.length === 0;
  }

  private renderDeleteGroup(): void {
    const deleteGroup = this.dialog.querySelector(".delete-group");
    if (deleteGroup) deleteGroup.innerHTML = deleteMarkup(this.isConfirmingDelete);
  }

  private button(action: string): HTMLButtonElement {
    return this.dialog.querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
  }

  private onClick = (event: Event): void => {
    const target = (event.target as Element).closest<HTMLElement>("button");
    if (!target) return;
    if (target.dataset.note) this.toggle(target.dataset.note);
    if (target.dataset.startFrom) this.startFrom(startingPoints[Number(target.dataset.startFrom)].degrees);
    const action = target.dataset.action;
    if (action === "cancel") this.close();
    if (action === "save") this.save();
    if (action === "hear") void this.hear();
    if (action === "delete") this.setConfirmingDelete(true);
    if (action === "cancel-delete") this.setConfirmingDelete(false);
    if (action === "confirm-delete") this.delete();
  };

  private onClose = (): void => {
    this.model?.player.stop();
  };

  private onInput = (event: Event): void => {
    if (event.target !== this.nameInput) return;
    this.isNameEdited = this.nameInput.value.trim() !== "";
    if (!this.isNameEdited) this.update();
  };

  private toggle(id: string): void {
    const key = this.dialog.querySelector<HTMLElement>(`[data-note="${id}"]`)!;
    if (this.selected.has(id)) {
      this.selected.delete(id);
    } else {
      this.selected.set(id, { degree: Number(key.dataset.degree) as ScaleDegree, octave: Number(key.dataset.octave) });
    }
    this.update();
  }

  private startFrom(degrees: readonly ScaleDegree[]): void {
    this.selected = new Map(degrees.map((degree) => [noteID({ degree, octave: 0 }), { degree, octave: 0 }]));
    this.update();
  }

  private save(): void {
    const notes = this.notes;
    const title = this.nameInput.value.trim() || defaultNoteSetTitle(notes);
    const noteSet = makeNoteSet(this.editing?.id ?? newNoteSetID(this.randomUUID), title, notes);
    if (!noteSet || !this.model) return;
    this.model.saveNoteSet(noteSet);
    this.close();
  }

  private async hear(): Promise<void> {
    if (!this.model) return;
    const notes = this.notes;
    await this.model.player.unlock();
    this.model.player.play(noteSetPreviewEvents(notes, this.model.settings.noteDuration, this.random));
  }

  private setConfirmingDelete(value: boolean): void {
    this.isConfirmingDelete = value;
    this.renderDeleteGroup();
    this.button(value ? "cancel-delete" : "delete").focus();
  }

  private delete(): void {
    if (this.editing) this.model?.deleteNoteSet(this.editing.id);
    this.close();
  }
}

function keyMarkup(pitch: number, left: number, width: number, isBlack: boolean): string {
  const note = noteOf(pitch);
  const name = solfege(note.degree);
  const spokenName = note.octave === 0 ? capitalized(name) : `Upper ${name}`;
  return (
    `<button type="button" class="editor-key ${isBlack ? "black" : "white"}" data-note="${noteID(note)}" ` +
    `data-degree="${note.degree}" data-octave="${note.octave}" aria-pressed="false" aria-label="${spokenName}" ` +
    `style="left: ${left}%; width: ${width}%">${name}${note.octave === 0 ? "" : "′"}</button>`
  );
}

const capitalized = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

function counted(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? "" : "s"}`;
}

function deleteMarkup(isConfirming: boolean): string {
  if (!isConfirming) return `<button type="button" class="row destructive" data-action="delete">Delete Note Set</button>`;
  return (
    `<div class="row confirm"><span>Delete this note set?</span><span class="confirm-actions">` +
    `<button type="button" data-action="cancel-delete">Cancel</button>` +
    `<button type="button" class="destructive" data-action="confirm-delete">Delete</button></span></div>`
  );
}
