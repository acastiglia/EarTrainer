import { degreeLabel, degreeOf, pitchName } from "../core";
import type { DegreeLabelStyle, Key, Pitch } from "../core";
import { escapeHtml } from "./html";
import { blackKeyHeightRatio, blackKeyWidthRatio, blackKeyX, blackPitches, labelSize, whiteKeyWidth, whitePitches } from "./pianoLayout";

const defaultSize = { width: 750, height: 200 };
const cornerRadius = 4;

export type KeyPressDetail = { pitch: Pitch };

export class PianoKeyboard extends HTMLElement {
  private _key: Key = 0;
  private _labelStyle: DegreeLabelStyle = "solfege";
  private _litPitches: ReadonlySet<Pitch> = new Set();
  private _answeredPitch: Pitch | undefined;
  private _answeredCorrectly = false;
  private size = defaultSize;
  private resizeObserver = new ResizeObserver(() => this.measure());

  get key(): Key { return this._key; }
  set key(value: Key) { this._key = value; this.render(); }

  get labelStyle(): DegreeLabelStyle { return this._labelStyle; }
  set labelStyle(value: DegreeLabelStyle) { this._labelStyle = value; this.render(); }

  get litPitches(): ReadonlySet<Pitch> { return this._litPitches; }
  set litPitches(value: ReadonlySet<Pitch>) { this._litPitches = value; this.render(); }

  get answeredPitch(): Pitch | undefined { return this._answeredPitch; }
  set answeredPitch(value: Pitch | undefined) { this._answeredPitch = value; this.render(); }

  get answeredCorrectly(): boolean { return this._answeredCorrectly; }
  set answeredCorrectly(value: boolean) { this._answeredCorrectly = value; this.render(); }

  connectedCallback(): void {
    this.addEventListener("pointerdown", this.onPointerDown);
    this.resizeObserver.observe(this);
    this.measure();
  }

  disconnectedCallback(): void {
    this.removeEventListener("pointerdown", this.onPointerDown);
    this.resizeObserver.disconnect();
  }

  private onPointerDown = (event: Event): void => {
    const keyElement = (event.target as Element).closest<SVGElement>("[data-pitch]");
    if (!keyElement) return;
    const pitch = Number(keyElement.dataset.pitch);
    this.dispatchEvent(new CustomEvent<KeyPressDetail>("key-press", { detail: { pitch }, bubbles: true }));
  };

  private measure(): void {
    const { width, height } = this.getBoundingClientRect();
    this.size = width > 0 && height > 0 ? { width, height } : defaultSize;
    this.render();
  }

  private render(): void {
    if (!this.isConnected) return;
    const { width, height } = this.size;
    const whiteWidth = whiteKeyWidth(width);
    const size = labelSize(whiteWidth);
    const whites = whitePitches.map((pitch, index) =>
      this.keyMarkup(pitch, { x: index * whiteWidth, width: whiteWidth, height, isBlack: false, labelSize: size }),
    );
    const blacks = blackPitches.map((pitch) =>
      this.keyMarkup(pitch, {
        x: blackKeyX(pitch, whiteWidth),
        width: whiteWidth * blackKeyWidthRatio,
        height: height * blackKeyHeightRatio,
        isBlack: true,
        labelSize: size * 0.8,
      }),
    );
    this.innerHTML =
      `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="group" aria-label="Piano keyboard">` +
      whites.join("") + blacks.join("") + `</svg>`;
  }

  private keyMarkup(pitch: Pitch, box: KeyBox): string {
    const degree = degreeOf(this._key, pitch);
    const label = degreeLabel(this._labelStyle, degree, this._key);
    const isTonic = degree === 0;
    const state = this.stateOf(pitch, isTonic);
    const colour = box.isBlack || state !== "idle" && state !== "tonic" ? "light" : "dark";
    const shape = roundedBottomPath(box.x, box.width, box.height);
    return (
      `<g class="piano-key ${box.isBlack ? "black" : "white"} ${state}" data-pitch="${pitch}" role="button" ` +
      `aria-label="${escapeHtml(`${label}, ${pitchName(pitch)}`)}">` +
      `<path class="base" d="${shape}"/>` +
      `<path class="fill" d="${shape}"/>` +
      `<text class="${colour}" x="${box.x + box.width / 2}" y="${box.height - box.labelSize * 0.5}" ` +
      `font-size="${box.labelSize}" font-weight="${isTonic ? 700 : 400}" text-anchor="middle">${escapeHtml(label)}</text>` +
      `</g>`
    );
  }

  private stateOf(pitch: Pitch, isTonic: boolean): KeyState {
    if (pitch === this._answeredPitch) return this._answeredCorrectly ? "correct" : "wrong";
    if (this._litPitches.has(pitch)) return "lit";
    return isTonic ? "tonic" : "idle";
  }
}

type KeyState = "idle" | "tonic" | "lit" | "correct" | "wrong";

interface KeyBox {
  x: number;
  width: number;
  height: number;
  isBlack: boolean;
  labelSize: number;
}

function roundedBottomPath(x: number, width: number, height: number): string {
  const r = cornerRadius;
  return `M${x} 0H${x + width}V${height - r}Q${x + width} ${height} ${x + width - r} ${height}H${x + r}Q${x} ${height} ${x} ${height - r}Z`;
}
