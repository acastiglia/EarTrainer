import { ToneRenderer } from "../core";
import type { NoteEvent } from "../core";
import type { Player } from "./contracts";

export type AudioContextFactory = () => AudioContext;

export class AudioPlayer implements Player {
  private context: AudioContext | undefined;
  private source: AudioBufferSourceNode | undefined;

  constructor(
    private readonly createContext: AudioContextFactory = () => new AudioContext(),
    private readonly renderer = new ToneRenderer(),
  ) {}

  async unlock(): Promise<void> {
    if (typeof navigator !== "undefined" && "audioSession" in navigator) {
      (navigator as Navigator & { audioSession: { type: string } }).audioSession.type = "playback";
    }
    this.context ??= this.createContext();
    if (this.context.state === "suspended") await this.context.resume();
  }

  play(events: readonly NoteEvent[]): void {
    this.stop();
    const context = this.context;
    if (!context) return;
    const samples = this.renderer.render([...events]);
    if (samples.length === 0) return;

    const buffer = context.createBuffer(1, samples.length, this.renderer.sampleRate);
    buffer.getChannelData(0).set(samples);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
    this.source = source;
  }

  stop(): void {
    this.source?.stop();
    this.source = undefined;
  }
}
