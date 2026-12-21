import { degreeLabel, degreeLabelStyles, degreeOf, pitchName, initialKeyboardRange } from "../core";
import type { DegreeLabelStyle, Key, Pitch, PitchRange, ScaleDegree } from "../core";
import { escapeHtml } from "./html";
import { blackKeyHeightRatio, blackKeyWidthRatio, blackKeyX, blackPitches, labelSize, visibleKeyFor, whiteKeyWidth, whitePitches } from "./pianoLayout";

const defaultSize = { width: 750, height: 200 };
const cornerRadius = 4;
const lineSpacing = 1.15;

export type KeyPressDetail = { pitch: Pitch };

export class PianoKeyboard extends HTMLElement {
  private _key: Key = 0;
  private _range: PitchRange = initialKeyboardRange;
  private _labelStyles: readonly DegreeLabelStyle[] = ["solfege"];
  private _activeDegrees: ReadonlySet<ScaleDegree> | undefined;
  private _litPitches: ReadonlySet<Pitch> = new Set();
  private _answeredPitch: Pitch | undefined;
  private _answeredCorrectly = false;
  private size = defaultSize;
  private resizeObserver = new ResizeObserver(() => this.measure());

  get key(): Key { return this._key; }
  set key(value: Key) { this._key = value; this.render(); }

  get range(): PitchRange { return this._range; }
  set range(value: PitchRange) { this._range = value; this.render(); }

  get labelStyles(): readonly DegreeLabelStyle[] { return this._labelStyles; }
  set labelStyles(value: readonly DegreeLabelStyle[]) { this._labelStyles = value; this.render(); }

  /**
   * Degrees in the exercise; keys for other degrees are dimmed and unlabelled (their accessible names keep the
   * labels), unless they are lit or answered. Undefined dims nothing and labels every key.
   */
  get activeDegrees(): ReadonlySet<ScaleDegree> | undefined { return this._activeDegrees; }
  set activeDegrees(value: ReadonlySet<ScaleDegree> | undefined) { this._activeDegrees = value; this.render(); }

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
    const range = this._range;
    const whiteWidth = whiteKeyWidth(width, range);
    const size = labelSize(whiteWidth, this._labelStyles.length);
    const answered = this._answeredPitch === undefined ? undefined : visibleKeyFor(this._answeredPitch, range);
    const whites = whitePitches(range).map((pitch, index) =>
      this.keyMarkup(pitch, answered, { x: index * whiteWidth, width: whiteWidth, height, isBlack: false, labelSize: size }),
    );
    const blacks = blackPitches(range).map((pitch) =>
      this.keyMarkup(pitch, answered, {
        x: blackKeyX(pitch, whiteWidth, range),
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

  private keyMarkup(pitch: Pitch, answered: Pitch | undefined, box: KeyBox): string {
    const degree = degreeOf(this._key, pitch);
    const labels = degreeLabelStyles
      .filter((style) => this._labelStyles.includes(style))
      .map((style) => degreeLabel(style, degree, this._key));
    const isTonic = degree === 0;
    const state = this.stateOf(pitch, answered, isTonic);
    const isDimmed = (state === "idle" || state === "tonic") && this._activeDegrees !== undefined && !this._activeDegrees.has(degree);
    const colour = box.isBlack || state !== "idle" && state !== "tonic" ? "light" : "dark";
    const shape = roundedBottomPath(box.x, box.width, box.height);
    return (
      `<g class="piano-key ${box.isBlack ? "black" : "white"} ${state}${isDimmed ? " dimmed" : ""}" data-pitch="${pitch}" role="button" ` +
      `aria-label="${escapeHtml([...labels, pitchName(pitch)].join(", "))}">` +
      `<path class="base" d="${shape}"/>` +
      `<path class="fill" d="${shape}"/>` +
      (isDimmed ? "" : labels.map((label, index) => labelMarkup(label, index, labels.length, colour, isTonic, box)).join("")) +
      `</g>`
    );
  }

  private stateOf(pitch: Pitch, answered: Pitch | undefined, isTonic: boolean): KeyState {
    if (pitch === answered) return this._answeredCorrectly ? "correct" : "wrong";
    if (this._litPitches.has(pitch)) return "lit";
    return isTonic ? "tonic" : "idle";
  }
}

function labelMarkup(label: string, index: number, count: number, colour: string, isTonic: boolean, box: KeyBox): string {
  const linesBelow = count - 1 - index;
  const y = box.height - box.labelSize * (0.5 + linesBelow * lineSpacing);
  return (
    `<text class="${colour}" x="${box.x + box.width / 2}" y="${y}" ` +
    `font-size="${box.labelSize}" font-weight="${isTonic ? 700 : 400}" text-anchor="middle">${escapeHtml(label)}</text>`
  );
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
