import { NoteEvent, noteEventEnd } from "./noteEvent";
import { frequency } from "./pitch";

export interface ToneRendererOptions {
  sampleRate: number;
  harmonics: number[];
  attack: number;
  release: number;
  decay: number;
  peak: number;
}

const defaultOptions: ToneRendererOptions = {
  sampleRate: 44_100,
  harmonics: [1, 0.45, 0.25, 0.12, 0.06],
  attack: 0.008,
  release: 0.12,
  decay: 1.6,
  peak: 0.9,
};

/** Mixes louder than this are scaled down to it, so they don't clip. */
export const toneCeiling = 1;

/**
 * Renders note events to mono PCM with a small additive synthesizer.
 *
 * The gain is fixed, so a note sounds equally loud whatever else is in the clip: a note at
 * level 1 peaks at no more than `peak`. Only a mix that would exceed `toneCeiling` is scaled down.
 */
export class ToneRenderer implements ToneRendererOptions {
  readonly sampleRate: number;
  readonly harmonics: number[];
  readonly attack: number;
  readonly release: number;
  readonly decay: number;
  readonly peak: number;

  constructor(options: Partial<ToneRendererOptions> = {}) {
    const merged = { ...defaultOptions, ...options };
    this.sampleRate = merged.sampleRate;
    this.harmonics = merged.harmonics;
    this.attack = merged.attack;
    this.release = merged.release;
    this.decay = merged.decay;
    this.peak = merged.peak;
  }

  render(events: NoteEvent[], concertA = 440): Float32Array {
    const totalSeconds = Math.max(0, ...events.map(noteEventEnd)) + this.release;
    const samples = new Float32Array(Math.ceil(totalSeconds * this.sampleRate));
    if (samples.length === 0) return samples;

    for (const event of events) {
      for (const pitch of event.pitches) {
        this.addNote(frequency(pitch, concertA), event, samples);
      }
    }
    this.applyGain(samples);
    return samples;
  }

  private applyGain(samples: Float32Array): void {
    const noteGain = this.peak / this.harmonics.reduce((sum, harmonic) => sum + harmonic, 0);
    const maxAmplitude = samples.reduce((max, sample) => Math.max(max, Math.abs(sample)), 0) * noteGain;
    const gain = Math.fround(maxAmplitude > toneCeiling ? noteGain * (toneCeiling / maxAmplitude) : noteGain);
    for (let index = 0; index < samples.length; index++) samples[index] *= gain;
  }

  private addNote(noteFrequency: number, event: NoteEvent, samples: Float32Array): void {
    const first = Math.trunc(event.start * this.sampleRate);
    const held = Math.trunc(event.duration * this.sampleRate);
    const count = held + Math.trunc(this.release * this.sampleRate);
    const nyquist = this.sampleRate / 2;

    for (let offset = 0; offset < count; offset++) {
      const index = first + offset;
      if (index >= samples.length) break;
      const t = offset / this.sampleRate;

      let envelope = Math.min(1, t / this.attack) * (event.isSustained ? 1 : Math.exp(-this.decay * t));
      if (offset >= held) {
        const releaseProgress = (offset - held) / (this.release * this.sampleRate);
        envelope *= Math.max(0, 1 - releaseProgress);
      }

      let value = 0;
      for (let n = 0; n < this.harmonics.length; n++) {
        const partial = noteFrequency * (n + 1);
        if (partial >= nyquist) break;
        value += this.harmonics[n] * Math.sin(2 * Math.PI * partial * t);
      }
      samples[index] += value * envelope * event.level;
    }
  }
}
