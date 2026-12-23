import { beforeEach, describe, expect, it, vi } from "vitest";
import "../../src/ui";
import { explainThisMarkup, infoButtonMarkup } from "../../src/ui/explainThisMarkup";
import { press } from "./fakes";

function setup(markup = infoButtonMarkup("What is it?", "<p>An explanation</p>")) {
  document.body.innerHTML = `${markup}<p class="elsewhere">Elsewhere</p>`;
  return popover(0);
}

function popover(index: number) {
  const element = document.querySelectorAll("explain-this")[index];
  const button = element.querySelector("button")!;
  const panel = element.querySelector<HTMLElement>(".explanation")!;
  return { element, button, panel };
}

const pointerDown = (target: Element) => target.dispatchEvent(new Event("pointerdown", { bubbles: true }));

describe("explain-this", () => {
  beforeEach(() => { document.body.innerHTML = ""; });

  it("starts closed, then opens and closes from its button, saying so", () => {
    const { button, panel } = setup();
    expect(panel.hidden).toBe(true);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    button.click();
    expect(panel.hidden).toBe(false);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    button.click();
    expect(panel.hidden).toBe(true);
    expect(button.getAttribute("aria-expanded")).toBe("false");
  });

  it("escapes its name, and has none when not given one", () => {
    const { button } = setup(explainThisMarkup({ trigger: "Why", triggerClass: "why", name: `"<b>"`, content: "" }));
    expect(button.getAttribute("aria-label")).toBe(`"<b>"`);
    expect(setup(explainThisMarkup({ trigger: "Why", triggerClass: "why", content: "" })).button.hasAttribute("aria-label")).toBe(false);
  });

  it("closes on a press elsewhere, but not inside the panel", () => {
    const { button, panel } = setup();
    button.click();
    pointerDown(panel.querySelector("p")!);
    expect(panel.hidden).toBe(false);
    pointerDown(document.querySelector(".elsewhere")!);
    expect(panel.hidden).toBe(true);
  });

  it("closes on Escape, returning focus, without the key reaching other shortcuts", () => {
    const shortcut = vi.fn();
    document.addEventListener("keydown", shortcut);
    const { button, panel } = setup();
    button.click();
    press("Escape", {}, document.body);
    expect(panel.hidden).toBe(true);
    expect(document.activeElement).toBe(button);
    expect(shortcut).not.toHaveBeenCalled();
    press("Escape", {}, document.body);
    expect(shortcut).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", shortcut);
  });

  it("closes on a scroll or a resize", () => {
    const { button, panel } = setup();
    button.click();
    document.querySelector(".elsewhere")!.dispatchEvent(new Event("scroll"));
    expect(panel.hidden).toBe(true);
    button.click();
    window.dispatchEvent(new Event("resize"));
    expect(panel.hidden).toBe(true);
  });

  it("closes any other open one when opened", () => {
    setup(infoButtonMarkup("First", "1") + infoButtonMarkup("Second", "2"));
    popover(0).button.click();
    popover(1).button.click();
    expect(popover(0).panel.hidden).toBe(true);
    expect(popover(1).panel.hidden).toBe(false);
  });

  it("stops listening when removed while open", () => {
    const shortcut = vi.fn();
    const { element, button } = setup();
    button.click();
    element.remove();
    document.addEventListener("keydown", shortcut);
    press("Escape", {}, document.body);
    expect(shortcut).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", shortcut);
  });
});
