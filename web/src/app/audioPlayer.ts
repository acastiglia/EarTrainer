import { PianoRenderer, ToneRenderer } from "../core";
import type { Instrument, NoteEvent, PianoSamples } from "../core";
import type { Player } from "./contracts";

export type AudioContextFactory = () => AudioContext;

/** The page events the player listens to; `document` in the browser. */
export interface PageLifecycle {
  readonly visibilityState: DocumentVisibilityState;
  addEventListener(type: "visibilitychange" | "pageshow", listener: () => void): void;
}

/**
 * Plays rendered note events through Web Audio.
 *
 * Browsers suspend audio when the page loses focus; iOS Safari leaves the context "interrupted"
 * and only lets it resume from a user gesture. So `unlock` and every `play` (both called from
 * taps and key presses) resume a context that isn't running. If a context is closed, or is still
 * not running after a resume asked for from a play, the next play replaces it, synchronously,
 * inside that gesture. Coming back to the page also tries a resume, which desktop browsers allow.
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
    const resumeIfVisible = () => {
      if (page?.visibilityState === "visible") void this.wake(false);
    };
    page?.addEventListener("visibilitychange", resumeIfVisible);
    page?.addEventListener("pageshow", resumeIfVisible);
  }

  async unlock(): Promise<void> {
    if (typeof navigator !== "undefined" && "audioSession" in navigator) {
      (navigator as Navigator & { audioSession: { type: string } }).audioSession.type = "playback";
    }
    this.context ??= this.createContext();
    await this.wake(true);
  }

  usePianoSamples(samples: PianoSamples): void {
    this.piano = new PianoRenderer(samples, this.synth);
  }

  play(events: readonly NoteEvent[]): void {
    this.stop();
    if (!this.context) return;
    void this.wake(true);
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

  private get renderer(): PianoRenderer | ToneRenderer {
    return this.instrument === "piano" && this.piano ? this.piano : this.synth;
  }

  /**
   * Makes the context run. A closed or stuck context is replaced, and `resume` is called, before
   * any `await`, so both happen inside the calling gesture. With `fromGesture`, a context that
   * still isn't running afterwards is marked stuck, to be replaced on the next play.
   */
  private async wake(fromGesture: boolean): Promise<void> {
    if (!this.context) return;
    if (this.needsNewContext || this.context.state === "closed") {
      const old = this.context;
      this.context = this.createContext();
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
    if (fromGesture && context === this.context && !isRunning) this.needsNewContext = true;
  }
}
