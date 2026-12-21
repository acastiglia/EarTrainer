import { PianoRenderer, ToneRenderer } from "../core";
import type { Instrument, NoteEvent, PianoSamples } from "../core";
import type { Player } from "./contracts";

export type AudioContextFactory = () => AudioContext;

/** Safari's `navigator.audioSession` (iOS 17+): how the page's audio mixes with other apps and the silent switch. */
export interface AudioSessionLike {
  type: string;
  readonly state?: string;
}

/** Plays a moment of silence through a media element, which makes iOS reactivate the page's audio session. */
export type MediaKick = () => void;

function browserAudioSession(): AudioSessionLike | undefined {
  if (typeof navigator === "undefined" || !("audioSession" in navigator)) return undefined;
  return (navigator as Navigator & { audioSession: AudioSessionLike }).audioSession;
}

/** A tenth of a second of 8-bit silence as a WAV data URL. */
function silentWavURL(): string {
  const samples = 800;
  const bytes = new Uint8Array(44 + samples);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) => [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, 8000, true);
  view.setUint32(28, 8000, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  text(36, "data");
  view.setUint32(40, samples, true);
  bytes.fill(128, 44);
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...bytes))}`;
}

function browserMediaKick(): MediaKick | undefined {
  if (typeof Audio === "undefined") return undefined;
  let element: HTMLAudioElement | undefined;
  return () => {
    element ??= new Audio(silentWavURL());
    element.currentTime = 0;
    void element.play().catch(() => undefined);
  };
}

/** The page events the player listens to: leaving the page, and the gestures that may start audio. */
export type PageEvent = "visibilitychange" | "pagehide" | "pointerup" | "touchend" | "keydown";

/** The page the player listens to; `document` in the browser. */
export interface PageLifecycle {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: PageEvent, listener: () => void, options?: AddEventListenerOptions): void;
}

/** The gestures that let iOS Safari start audio; the player wakes its context on each, before the tap's own handler. */
const gestureEvents: readonly PageEvent[] = ["pointerup", "touchend", "keydown"];

/**
 * Plays rendered note events through Web Audio.
 *
 * Browsers suspend audio when the page loses focus. iOS Safari is unreliable about coming back:
 * the context may be "interrupted" and refuse to resume outside a gesture, or report "running"
 * while playing nothing. A context created inside a gesture always works, so:
 * - Leaving the page (hidden or pagehide), or the context being interrupted or suspended by the
 *   browser, marks the context to be replaced. Replacing is cheap: buffers are made per play.
 * - The first gesture anywhere on the page (pointerup, touchend or keydown, in the capture phase,
 *   so before the tap's own handler plays) replaces a marked context and resumes one that isn't
 *   running, synchronously inside that gesture.
 * - `unlock` and every `play` do the same, and a context still not running after a resume asked
 *   for from a play is replaced on the next one.
 * Replacing the context is not always enough: iOS can also leave the page's audio session inactive, so that even a
 * new, running context is silent. So every replacement also resets the session type (off "playback" and back) and plays
 * a moment of silence through a media element, both of which make iOS reactivate the session, inside the gesture.
 */
export class AudioPlayer implements Player {
  /** The piano plays only once its samples are loaded; until then, and for "synth", the synthesizer plays. */
  instrument: Instrument = "piano";
  private piano: PianoRenderer | undefined;
  private context: AudioContext | undefined;
  private source: AudioBufferSourceNode | undefined;
  private needsNewContext = false;

  constructor(
    private readonly createContext: AudioContextFactory = () => new AudioContext(),
    private readonly synth = new ToneRenderer(),
    page: PageLifecycle | undefined = typeof document === "undefined" ? undefined : document,
    private readonly session: AudioSessionLike | undefined = browserAudioSession(),
    private readonly kickMedia: MediaKick | undefined = browserMediaKick(),
  ) {
    const markIfHidden = () => {
      if (page?.visibilityState === "hidden") this.leavePage();
    };
    page?.addEventListener("visibilitychange", markIfHidden);
    page?.addEventListener("pagehide", () => this.leavePage());
    const wakeOnGesture = () => {
      if (this.context && (this.needsNewContext || this.context.state !== "running")) void this.wake();
    };
    for (const type of gestureEvents) page?.addEventListener(type, wakeOnGesture, { capture: true, passive: true });
  }

  /** How many contexts have been made, for the status line. */
  private contextsMade = 0;

  async unlock(): Promise<void> {
    if (this.session) this.session.type = "playback";
    this.context ??= this.newContext();
    await this.wake();
  }

  /** Stops playing and replaces the context and reactivates the audio session, inside the calling gesture. */
  async restart(): Promise<void> {
    this.stop();
    if (!this.context) return this.unlock();
    this.needsNewContext = true;
    await this.wake();
  }

  /** The audio output's state in a few words, to show after Restart audio: "running · 48 kHz · session playback, active". */
  get status(): string {
    const context = this.context;
    if (!context) return "not started";
    const parts = [String(context.state), `${Math.round(context.sampleRate / 1000)} kHz`, `${this.contextsMade} made`];
    if (this.session) parts.push(`session ${this.session.type}${this.session.state ? `, ${this.session.state}` : ""}`);
    return parts.join(" · ");
  }

  usePianoSamples(samples: PianoSamples): void {
    this.piano = new PianoRenderer(samples, this.synth);
  }

  play(events: readonly NoteEvent[]): void {
    this.stop();
    if (!this.context) return;
    void this.wake();
    const context = this.context;
    const renderer = this.renderer;
    const samples = renderer.render([...events]);
    if (samples.length === 0) return;

    const buffer = context.createBuffer(1, samples.length, renderer.sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    this.source = source;
  }

  stop(): void {
    try {
      this.source?.stop();
    } catch {
      // A source on a context that has since closed can't be stopped, and is silent anyway.
    }
    this.source = undefined;
  }

  /** Stops playing and marks the context to be replaced on the next gesture or play. */
  private leavePage(): void {
    this.stop();
    if (this.context) this.needsNewContext = true;
  }

  private newContext(): AudioContext {
    this.contextsMade += 1;
    return this.watch(this.createContext());
  }

  /** Resets the session type and plays silence through a media element, so iOS reactivates the page's audio session. */
  private reactivateSession(): void {
    if (this.session) {
      this.session.type = "auto";
      this.session.type = "playback";
    }
    this.kickMedia?.();
  }

  /** A context the browser interrupts or suspends (iOS on a call, Siri, another app's audio) is replaced, as on leaving. */
  private watch(context: AudioContext): AudioContext {
    context.addEventListener?.("statechange", () => {
      const state = context.state as AudioContextState | "interrupted";
      if (context === this.context && (state === "interrupted" || state === "suspended")) this.needsNewContext = true;
    });
    return context;
  }

  private get renderer(): PianoRenderer | ToneRenderer {
    return this.instrument === "piano" && this.piano ? this.piano : this.synth;
  }

  /**
   * Makes the context run. A closed or marked context is replaced, and `resume` is called, before
   * any `await`, so both happen inside the calling gesture. A context that still isn't running
   * afterwards is marked, to be replaced on the next gesture or play.
   */
  private async wake(): Promise<void> {
    if (!this.context) return;
    if (this.needsNewContext || this.context.state === "closed") {
      const old = this.context;
      this.reactivateSession();
      this.context = this.newContext();
      this.needsNewContext = false;
      if (old.state !== "closed") void old.close().catch(() => undefined);
    }
    const context = this.context;
    if (context.state === "running") return;
    try {
      await context.resume();
    } catch {
      // Refused, for example outside a gesture on iOS; a later play tries again.
    }
    // `state` changes while awaiting, which TypeScript can't see.
    const isRunning = (context.state as AudioContextState) === "running";
    if (context === this.context && !isRunning) this.needsNewContext = true;
  }
}
