const gapToButton = 6;
const gapToViewport = 12;

/**
 * A button that shows an explanation beside it, until a press elsewhere, Escape, a scroll or a resize. The popover
 * is "manual" because light dismiss is unreliable on iOS Safari; it is a popover at all to reach the top layer, out
 * of the reach of clipping ancestors.
 */
export class ExplainThis extends HTMLElement {
  connectedCallback(): void {
    this.addEventListener("click", this.onClick);
  }

  disconnectedCallback(): void {
    this.removeEventListener("click", this.onClick);
    this.close();
  }

  private get button(): HTMLButtonElement {
    return this.querySelector("button")!;
  }

  private get panel(): HTMLElement {
    return this.querySelector<HTMLElement>(".explanation")!;
  }

  private get isOpen(): boolean {
    return !this.panel.hidden;
  }

  private onClick = (event: Event): void => {
    if (!this.button.contains(event.target as Node)) return;
    if (this.isOpen) this.close();
    else this.open();
  };

  private open(): void {
    for (const other of document.querySelectorAll<ExplainThis>("explain-this")) other.close();
    this.panel.hidden = false;
    this.panel.showPopover?.();
    this.button.setAttribute("aria-expanded", "true");
    this.place();
    window.addEventListener("pointerdown", this.onPointerDown, true);
    window.addEventListener("keydown", this.onKeyDown, true);
    window.addEventListener("scroll", this.onViewportChange, true);
    window.addEventListener("resize", this.onViewportChange);
  }

  close(): void {
    if (!this.isOpen) return;
    window.removeEventListener("pointerdown", this.onPointerDown, true);
    window.removeEventListener("keydown", this.onKeyDown, true);
    window.removeEventListener("scroll", this.onViewportChange, true);
    window.removeEventListener("resize", this.onViewportChange);
    if (this.panel.isConnected) this.panel.hidePopover?.();
    this.panel.hidden = true;
    this.button.setAttribute("aria-expanded", "false");
  }

  /** Below the button, or above it when it doesn't fit below, centred on it and kept inside the viewport. */
  private place(): void {
    const button = this.button.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = this.panel;
    const below = button.bottom + gapToButton;
    const fitsBelow = below + height <= window.innerHeight - gapToViewport;
    const top = fitsBelow ? below : button.top - gapToButton - height;
    const centred = button.left + button.width / 2 - width / 2;
    const left = Math.min(centred, window.innerWidth - gapToViewport - width);
    this.panel.style.top = `${Math.max(gapToViewport, top)}px`;
    this.panel.style.left = `${Math.max(gapToViewport, left)}px`;
  }

  private onPointerDown = (event: Event): void => {
    if (!this.contains(event.target as Node)) this.close();
  };

  /** Stopped in the capture phase, so that closing doesn't also trigger a screen's own Escape shortcut. */
  private onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    event.preventDefault();
    this.close();
    this.button.focus();
  };

  private onViewportChange = (): void => {
    this.close();
  };
}
