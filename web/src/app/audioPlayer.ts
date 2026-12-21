import { PianoRenderer, ToneRenderer } from "../core";
import type { Instrument, NoteEvent, PianoSamples } from "../core";
import type { Player } from "./contracts";

export type AudioContextFactory = () => AudioContext;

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

  async unlock(): Promise<void> {
    if (typeof navigator !== "undefined" && "audioSession" in navigator) {
      (navigator as Navigator & { audioSession: { type: string } }).audioSession.type = "playback";
    }
    this.context ??= this.watch(this.createContext());
    await this.wake();
  }

  /** Stops playing and replaces the context, inside the calling gesture; creates one if there is none yet. */
  async restart(): Promise<void> {
    this.stop();
    if (!this.context) return this.unlock();
    this.needsNewContext = true;
    await this.wake();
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
      this.context = this.watch(this.createContext());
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
