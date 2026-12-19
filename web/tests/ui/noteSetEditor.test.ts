import { beforeEach, describe, expect, it } from "vitest";
import "../../src/ui";
import { makeNoteSet } from "../../src/core";
import type { NoteSetEditor } from "../../src/ui/noteSetEditor";
import { FakeModel, mount } from "./fakes";

function setup() {
  const model = new FakeModel();
  const editor = mount(document.createElement("note-set-editor") as NoteSetEditor);
  editor.model = model;
  editor.randomUUID = () => "new";
  editor.random = () => 0;
  return { model, editor };
}

const miFaTi = makeNoteSet("custom-1", "Mi, Fa, Ti", [{ degree: 4, octave: 0 }, { degree: 5, octave: 0 }, { degree: 11, octave: 0 }])!;

function key(editor: HTMLElement, label: string): HTMLButtonElement {
  return editor.querySelector<HTMLButtonElement>(`.editor-key[aria-label="${label}"]`)!;
}

function button(editor: HTMLElement, text: string): HTMLButtonElement {
  return [...editor.querySelectorAll("button")].find((candidate) => candidate.textContent === text)!;
}

const nameInput = (editor: HTMLElement) => editor.querySelector<HTMLInputElement>("[name=title]")!;
const saveButton = (editor: HTMLElement) => button(editor, "Save");
const pressedLabels = (editor: HTMLElement) =>
  [...editor.querySelectorAll('.editor-key[aria-pressed="true"]')].map((element) => element.getAttribute("aria-label"));

function typeName(editor: HTMLElement, text: string): void {
  nameInput(editor).value = text;
  nameInput(editor).dispatchEvent(new Event("input", { bubbles: true }));
}

describe("note-set-editor", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("opens empty as a new note set, with two octaves of unpressed toggle keys", () => {
    const { editor } = setup();
    editor.open();
    expect(editor.isOpen).toBe(true);
    expect(editor.querySelector("h2")!.textContent).toBe("New Note Set");
    expect(editor.querySelectorAll(".editor-key.white")).toHaveLength(14);
    expect(editor.querySelectorAll(".editor-key.black")).toHaveLength(10);
    expect(pressedLabels(editor)).toEqual([]);
    expect(key(editor, "Fa").textContent).toBe("fa");
    expect(key(editor, "Upper re").textContent).toBe("re′");
    expect(button(editor, "Delete Note Set")).toBeUndefined();
  });

  it("toggles a note on and off when its key is pressed", () => {
    const { editor } = setup();
    editor.open();
    key(editor, "Fa").click();
    expect(key(editor, "Fa").getAttribute("aria-pressed")).toBe("true");
    key(editor, "Fa").click();
    expect(key(editor, "Fa").getAttribute("aria-pressed")).toBe("false");
  });

  it("keeps Save disabled with a message until two different degrees are chosen", () => {
    const { editor } = setup();
    editor.open();
    const validity = editor.querySelector(".validity")!;
    expect(saveButton(editor).disabled).toBe(true);
    expect(validity.textContent).toBe("Choose at least two different degrees");
    key(editor, "Do").click();
    key(editor, "Upper do").click();
    expect(saveButton(editor).disabled).toBe(true);
    key(editor, "Sol").click();
    expect(saveButton(editor).disabled).toBe(false);
    expect(validity.textContent).toBe("");
  });

  it("counts the notes and degrees", () => {
    const { editor } = setup();
    editor.open();
    const count = editor.querySelector(".note-count")!;
    expect(count.textContent).toBe("0 notes · 0 degrees");
    key(editor, "Do").click();
    expect(count.textContent).toBe("1 note · 1 degree");
    key(editor, "Upper do").click();
    key(editor, "Mi").click();
    expect(count.textContent).toBe("3 notes · 2 degrees");
  });

  it("names the set after its notes until a name is typed", () => {
    const { editor } = setup();
    editor.open();
    key(editor, "Ti").click();
    key(editor, "Mi").click();
    key(editor, "Fa").click();
    expect(nameInput(editor).value).toBe("Mi, Fa, Ti");
    typeName(editor, "Tendency");
    key(editor, "Do").click();
    expect(nameInput(editor).value).toBe("Tendency");
  });

  it("follows the notes again once the typed name is cleared", () => {
    const { editor } = setup();
    editor.open();
    key(editor, "Mi").click();
    typeName(editor, "Mine");
    typeName(editor, "");
    key(editor, "Sol").click();
    expect(nameInput(editor).value).toBe("Mi, Sol");
  });

  it("fills the keyboard from a starting point and clears it", () => {
    const { editor } = setup();
    editor.open();
    button(editor, "Pentatonic").click();
    expect(pressedLabels(editor)).toEqual(["Do", "Re", "Mi", "Sol", "La"]);
    button(editor, "All 12").click();
    expect(pressedLabels(editor)).toHaveLength(12);
    button(editor, "Clear").click();
    expect(pressedLabels(editor)).toEqual([]);
  });

  it("saves a new set with a custom id, selects it and closes", () => {
    const { model, editor } = setup();
    editor.open();
    button(editor, "Triad").click();
    key(editor, "Upper re").click();
    saveButton(editor).click();
    expect(model.customNoteSets).toEqual([
      makeNoteSet("custom-new", "Do, Mi, Sol, Re", [
        { degree: 0, octave: 0 }, { degree: 4, octave: 0 }, { degree: 7, octave: 0 }, { degree: 2, octave: 1 },
      ]),
    ]);
    expect(model.settings.noteSetID).toBe("custom-new");
    expect(editor.isOpen).toBe(false);
  });

  it("closes without saving on Cancel", () => {
    const { model, editor } = setup();
    editor.open();
    button(editor, "Triad").click();
    button(editor, "Cancel").click();
    expect(model.customNoteSets).toEqual([]);
    expect(editor.isOpen).toBe(false);
  });

  it("plays a cadence then the chosen notes for Hear It", async () => {
    const { model, editor } = setup();
    editor.open();
    expect(button(editor, "Hear It").disabled).toBe(true);
    key(editor, "Sol").click();
    key(editor, "Mi").click();
    button(editor, "Hear It").click();
    await Promise.resolve();
    expect(model.unlockCalls).toBe(1);
    const melody = model.played[0].slice(4).map((event) => event.pitches);
    expect(melody).toEqual([[64], [67]]);
  });

  describe("an existing set", () => {
    function editing() {
      const context = setup();
      context.model.saveNoteSet(miFaTi);
      context.editor.open(miFaTi);
      return context;
    }

    it("opens with its notes and name", () => {
      const { editor } = editing();
      expect(editor.querySelector("h2")!.textContent).toBe("Edit Note Set");
      expect(pressedLabels(editor)).toEqual(["Mi", "Fa", "Ti"]);
      expect(nameInput(editor).value).toBe("Mi, Fa, Ti");
    });

    it("renames the set, keeping its id", () => {
      const { model, editor } = editing();
      typeName(editor, "Tendency tones");
      saveButton(editor).click();
      expect(model.customNoteSets).toEqual([{ ...miFaTi, title: "Tendency tones" }]);
    });

    it("keeps a typed name when the notes change", () => {
      const { model, editor } = setup();
      const named = { ...miFaTi, title: "Tendency tones" };
      model.saveNoteSet(named);
      editor.open(named);
      key(editor, "Do").click();
      expect(nameInput(editor).value).toBe("Tendency tones");
    });

    it("deletes the set after confirming", () => {
      const { model, editor } = editing();
      button(editor, "Delete Note Set").click();
      expect(model.customNoteSets).toEqual([miFaTi]);
      editor.querySelector<HTMLButtonElement>(".delete-group [data-action=cancel-delete]")!.click();
      expect(editor.isOpen).toBe(true);
      button(editor, "Delete Note Set").click();
      button(editor, "Delete").click();
      expect(model.customNoteSets).toEqual([]);
      expect(model.settings.noteSetID).toBe("doMiSol");
      expect(editor.isOpen).toBe(false);
    });
  });
});
