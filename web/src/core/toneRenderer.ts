import { NoteEvent, noteEventEnd } from "./noteEvent";
import { Pitch, frequency } from "./pitch";
import { SeededRandomNumberGenerator } from "./seededRandomNumberGenerator";

export interface ToneRendererOptions {
  sampleRate: number;
  /** Relative strengths of the fundamental and its overtones, before `spectralCutoff` is applied. */
  harmonics: number[];
  attack: number;
  release: number;
  /** Exponential decay rate of the fundamental while a note is held, per second. */
  decay: number;
  /** The most a single note at level 1 can reach. */
  peak: number;
  /**
   * How much faster each partial decays than the one below it, as a fraction of `decay`.
   * A struck string loses its upper partials first, so the tone darkens as it rings.
   */
  partialDecay: number;
  /**
   * String stiffness B: partial n sounds at n·f·√((1 + B·n²) / (1 + B)), stretched sharp
   * like a piano's, while the fundamental stays at the note's pitch.
   */
  inharmonicity: number;
  /**
   * Partials are weighted by 1 / (1 + (frequency / spectralCutoff)²), so treble notes keep
   * fewer and softer overtones than bass notes. Infinity leaves `harmonics` unchanged.
   */
  spectralCutoff: number;
  /**
   * Each of the lowest `unisonPartials` partials is played by two strings this many cents
   * apart, whose slow beating gives a piano's chorus.
   */
  unisonDetune: number;
  unisonPartials: number;
  /** Level of the noise burst at the start of a struck note, relative to the tone. */
  hammerLevel: number;
  /** Seconds the hammer noise lasts. */
  hammerDuration: number;
  /** Level of the reverberated mix added to the dry mix; 0 turns the reverb off. */
  reverbLevel: number;
  /** Seconds the reverb takes to fade by 60 dB; the render is this much longer to hold the tail. */
  reverbTime: number;
}

const defaultOptions: ToneRendererOptions = {
  sampleRate: 44_100,
  harmonics: [1, 0.7, 0.45, 0.3, 0.2, 0.14, 0.1, 0.07, 0.05, 0.035],
  attack: 0.005,
  release: 0.12,
  decay: 1.6,
  peak: 0.9,
  partialDecay: 0.6,
  inharmonicity: 2e-4,
  spectralCutoff: 2_500,
  unisonDetune: 1,
  unisonPartials: 3,
  hammerLevel: 0.1,
  hammerDuration: 0.012,
  reverbLevel: 0.2,
  reverbTime: 1,
};

/** Mixes louder than this are scaled down to it, so they don't clip. */
export const toneCeiling = 1;

/** Cutoff of the two low-pass stages that soften the hammer noise into a thump. */
const hammerCutoff = 1200;

interface StringPartial {
  frequency: number;
  amplitude: number;
  decayRate: number;
}

/** Freeverb's first four comb and two allpass delays, in samples at 44.1 kHz. */
const combDelays = [1116, 1188, 1277, 1356];
const allpassDelays = [556, 441];
const combDamping = 0.2;
const allpassFeedback = 0.5;

/**
 * Renders note events to mono PCM with a small piano-like additive synthesizer.
 *
 * Each note is a set of slightly inharmonic partials that decay faster the higher they are,
 * a short burst of hammer noise, and detuned unison strings; the mix goes through a light reverb.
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
  readonly partialDecay: number;
  readonly inharmonicity: number;
  readonly spectralCutoff: number;
  readonly unisonDetune: number;
  readonly unisonPartials: number;
  readonly hammerLevel: number;
  readonly hammerDuration: number;
  readonly reverbLevel: number;
  readonly reverbTime: number;

  constructor(options: Partial<ToneRendererOptions> = {}) {
    const merged = { ...defaultOptions, ...options };
    this.sampleRate = merged.sampleRate;
    this.harmonics = merged.harmonics;
    this.attack = merged.attack;
    this.release = merged.release;
    this.decay = merged.decay;
    this.peak = merged.peak;
    this.partialDecay = merged.partialDecay;
    this.inharmonicity = merged.inharmonicity;
    this.spectralCutoff = merged.spectralCutoff;
    this.unisonDetune = merged.unisonDetune;
    this.unisonPartials = merged.unisonPartials;
    this.hammerLevel = merged.hammerLevel;
    this.hammerDuration = merged.hammerDuration;
    this.reverbLevel = merged.reverbLevel;
    this.reverbTime = merged.reverbTime;
  }

  /** Seconds of reverb tail added after the last note's release. */
  get reverbTail(): number {
    return this.hasReverb ? this.reverbTime : 0;
  }

  render(events: NoteEvent[], concertA = 440): Float32Array {
    const mix = this.silentMix(events, this.release);
    if (mix.length === 0) return new Float32Array(0);

    for (const event of events) {
      for (const pitch of event.pitches) this.addNote(pitch, event, concertA, mix);
    }
    return this.finished(mix);
  }

  /**
   * A silent mix long enough for `events`, a release of `release` seconds after the last, and the reverb tail.
   * For `PianoRenderer`, like `addNote` and `finished`.
   */
  silentMix(events: NoteEvent[], release: number): Float64Array {
    const totalSeconds = Math.max(0, ...events.map(noteEventEnd)) + release + this.reverbTail;
    return new Float64Array(Math.ceil(totalSeconds * this.sampleRate));
  }

  /** Adds the reverb and applies the fixed gain to a mix in which each note at level 1 peaks at no more than 1. */
  finished(mix: Float64Array): Float32Array {
    if (this.hasReverb) this.addReverb(mix);
    return this.scaledToPeak(mix);
  }

  private get hasReverb(): boolean {
    return this.reverbLevel > 0 && this.reverbTime > 0;
  }

  /**
   * Each note's partials sum to at most 1 and the reverb passes about unit gain, so a note with its
   * reverb stays within 1 + `reverbLevel`. Dividing `peak` by that is the fixed gain, unless the
   * mix would pass the ceiling.
   */
  private scaledToPeak(mix: Float64Array): Float32Array {
    const noteGain = this.peak / (1 + (this.hasReverb ? this.reverbLevel : 0));
    let loudest = 0;
    for (const sample of mix) loudest = Math.max(loudest, Math.abs(sample));
    const gain = loudest * noteGain > toneCeiling ? toneCeiling / loudest : noteGain;
    const samples = new Float32Array(mix.length);
    for (let index = 0; index < mix.length; index++) samples[index] = mix[index] * gain;
    return samples;
  }

  addNote(pitch: Pitch, event: NoteEvent, concertA: number, mix: Float64Array): void {
    const first = Math.trunc(event.start * this.sampleRate);
    const held = Math.trunc(event.duration * this.sampleRate);
    const count = Math.min(held + Math.trunc(this.release * this.sampleRate), mix.length - first);
    if (count <= 0) return;

    const envelope = this.envelope(count, held);
    for (const partial of this.partials(frequency(pitch, concertA), event.isSustained)) {
      this.addPartial(partial, event.level, envelope, first, mix);
    }
    if (!event.isSustained) {
      this.addHammer((BigInt(pitch) << 32n) | BigInt(first), event.level, count, first, mix);
    }
  }

  /**
   * A sustained note's partial strengths as harmonic amplitudes, index n for harmonic n (0 is unused), at level 1 and
   * the renderer's fixed gain without reverb: the wave of an oscillator playing the note. The tiny inharmonicity is
   * left out, since an oscillator's partials are exact harmonics.
   */
  sustainedHarmonics(pitch: Pitch, concertA = 440): number[] {
    const gain = this.peak / (1 + (this.hasReverb ? this.reverbLevel : 0));
    return [0, ...this.partials(frequency(pitch, concertA), true).map(({ amplitude }) => amplitude * gain)];
  }

  /** The shared attack and release ramps of a note held for `held` samples. */
  private envelope(count: number, held: number): Float64Array {
    const envelope = new Float64Array(count).fill(1);
    const attackLength = Math.min(count, Math.ceil(this.attack * this.sampleRate));
    for (let offset = 0; offset < attackLength; offset++) {
      envelope[offset] = Math.min(1, offset / this.sampleRate / this.attack);
    }
    for (let offset = held; offset < count; offset++) {
      const releaseProgress = (offset - held) / (this.release * this.sampleRate);
      envelope[offset] *= Math.max(0, 1 - releaseProgress);
    }
    return envelope;
  }

  /**
   * The partials below Nyquist, scaled so the strengths of all partials sum to 1.
   * A sustained note is a steady tone: no decay and no beating unison.
   */
  private partials(noteFrequency: number, isSustained: boolean): StringPartial[] {
    const nyquist = this.sampleRate / 2;
    const partials: StringPartial[] = [];
    let totalStrength = 0;
    this.harmonics.forEach((harmonic, index) => {
      const n = index + 1;
      const partialFrequency =
        noteFrequency * n * Math.sqrt((1 + this.inharmonicity * n * n) / (1 + this.inharmonicity));
      const strength = harmonic / (1 + Math.pow(partialFrequency / this.spectralCutoff, 2));
      totalStrength += strength;
      const decayRate = isSustained ? 0 : this.decay * (1 + this.partialDecay * (n - 1));
      const strings =
        !isSustained && index < this.unisonPartials && this.unisonDetune !== 0
          ? [-this.unisonDetune / 2, this.unisonDetune / 2]
          : [0];
      for (const cents of strings) {
        const stringFrequency = partialFrequency * Math.pow(2, cents / 1_200);
        if (stringFrequency >= nyquist) continue;
        partials.push({ frequency: stringFrequency, amplitude: strength / strings.length, decayRate });
      }
    });
    if (totalStrength <= 0) return [];
    return partials.map((partial) => ({ ...partial, amplitude: partial.amplitude / totalStrength }));
  }

  /**
   * A decaying sine, generated by the recurrence sin((k+1)w) = 2cos(w)·sin(kw) − sin((k−1)w)
   * rather than calling `sin` per sample.
   */
  private addPartial(
    partial: StringPartial,
    level: number,
    envelope: Float64Array,
    first: number,
    mix: Float64Array,
  ): void {
    const step = (2 * Math.PI * partial.frequency) / this.sampleRate;
    const twiceCosine = 2 * Math.cos(step);
    const decayPerSample = Math.exp(-partial.decayRate / this.sampleRate);
    let amplitude = partial.amplitude * level;
    let previous = -Math.sin(step);
    let current = 0;
    for (let offset = 0; offset < envelope.length; offset++) {
      mix[first + offset] += amplitude * envelope[offset] * current;
      const next = twiceCosine * current - previous;
      previous = current;
      current = next;
      amplitude *= decayPerSample;
    }
  }

  /**
   * Noise, low-passed twice and shaped by a smooth rise and fall over `hammerDuration`: the soft thump of the hammer on the string.
   * Seeded from the note, so a render is reproducible and matches the Swift core.
   */
  private addHammer(seed: bigint, level: number, count: number, first: number, mix: Float64Array): void {
    const length = Math.min(Math.trunc(this.hammerDuration * this.sampleRate), count);
    if (this.hammerLevel <= 0 || length <= 0) return;
    const generator = new SeededRandomNumberGenerator(seed);
    const smoothing = 1 - Math.exp((-2 * Math.PI * hammerCutoff) / this.sampleRate);
    let low = 0;
    let lower = 0;
    for (let offset = 0; offset < length; offset++) {
      const white = generator.nextFloat() * 2 - 1;
      low += smoothing * (white - low);
      lower += smoothing * (low - lower);
      const window = Math.sin((Math.PI * offset) / length);
      mix[first + offset] += this.hammerLevel * level * lower * window * window;
    }
  }


  /** A small Schroeder reverb: parallel damped combs, then allpasses in series to diffuse them. */
  private addReverb(mix: Float64Array): void {
    const wet = new Float64Array(mix.length);
    for (const delay of combDelays) this.addComb(this.scaledDelay(delay), mix, wet);
    for (const delay of allpassDelays) applyAllpass(this.scaledDelay(delay), wet);
    for (let index = 0; index < mix.length; index++) mix[index] += this.reverbLevel * wet[index];
  }

  private scaledDelay(delay: number): number {
    return Math.max(1, Math.trunc((delay * this.sampleRate) / 44_100));
  }

  /**
   * A feedback comb that fades by 60 dB in `reverbTime`, with a low-pass in the loop so highs die
   * first. The input is scaled so that together the combs pass about unit power.
   */
  private addComb(delay: number, input: Float64Array, wet: Float64Array): void {
    const feedback = Math.pow(10, (-3 * delay) / (this.reverbTime * this.sampleRate));
    const inputGain = Math.sqrt(1 - feedback * feedback) / Math.sqrt(combDelays.length);
    const buffer = new Float64Array(delay);
    let position = 0;
    let damped = 0;
    for (let index = 0; index < input.length; index++) {
      const delayed = buffer[position];
      damped = delayed * (1 - combDamping) + damped * combDamping;
      buffer[position] = input[index] * inputGain + damped * feedback;
      wet[index] += delayed;
      position = position + 1 === delay ? 0 : position + 1;
    }
  }
}

function applyAllpass(delay: number, signal: Float64Array): void {
  const buffer = new Float64Array(delay);
  let position = 0;
  for (let index = 0; index < signal.length; index++) {
    const delayed = buffer[position];
    const input = signal[index];
    buffer[position] = input + delayed * allpassFeedback;
    signal[index] = delayed - input;
    position = position + 1 === delay ? 0 : position + 1;
  }
}
