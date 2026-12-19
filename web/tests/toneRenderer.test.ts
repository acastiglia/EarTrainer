import { describe, expect, it } from "vitest";
import { Pitch, ToneRenderer, a4, cadenceEvents, frequency, middleC, noteEvent, toneCeiling } from "../src/core";

const rate = 8_000;
const a3 = 57;
const a2 = 45;

function window(samples: Float32Array, from: number, to: number): Float32Array {
  return samples.slice(Math.trunc(from * rate), Math.trunc(to * rate));
}

function peakBetween(samples: Float32Array, from: number, to: number): number {
  return window(samples, from, to).reduce((max, s) => Math.max(max, Math.abs(s)), 0);
}

function rmsBetween(samples: Float32Array, from: number, to: number): number {
  const part = window(samples, from, to);
  return Math.sqrt(part.reduce((sum, s) => sum + s * s, 0) / part.length);
}

/** The Goertzel algorithm: the magnitude of one DFT bin. */
function magnitude(samples: Float32Array, frequencyHz: number, from: number, to: number): number {
  const coefficient = 2 * Math.cos((2 * Math.PI * frequencyHz) / rate);
  let previous = 0;
  let beforePrevious = 0;
  for (const sample of window(samples, from, to)) {
    const current = sample + coefficient * previous - beforePrevious;
    beforePrevious = previous;
    previous = current;
  }
  return Math.sqrt(previous * previous + beforePrevious * beforePrevious - coefficient * previous * beforePrevious);
}

/** Plain decaying partials, with nothing else in the way of measuring their spectrum. */
function plainRenderer(inharmonicity = 0): ToneRenderer {
  return new ToneRenderer({ sampleRate: rate, inharmonicity, unisonDetune: 0, hammerLevel: 0, reverbLevel: 0 });
}

function fourthToFundamental(samples: Float32Array, from: number, to: number): number {
  return magnitude(samples, 880, from, to) / magnitude(samples, 220, from, to);
}

function targetPeaks(renderer: ToneRenderer): { afterCadence: number; alone: number } {
  const afterCadence = renderer.render([...cadenceEvents(0, 0.6), noteEvent([67], 3, 0.9)]);
  const alone = renderer.render([noteEvent([67], 0, 0.9)]);
  return { afterCadence: peakBetween(afterCadence, 3, 3.5), alone: peakBetween(alone, 0, 0.5) };
}

describe("ToneRenderer", () => {
  it("covers the events, the release and the reverb tail", () => {
    const events = [noteEvent([a4], 0, 0.5), noteEvent([middleC], 0.5, 0.5)];
    const renderer = new ToneRenderer({ sampleRate: rate });
    expect(renderer.render(events).length).toBe(Math.ceil((1 + renderer.release + renderer.reverbTime) * rate));
    const dry = new ToneRenderer({ sampleRate: rate, reverbLevel: 0 });
    expect(dry.render(events).length).toBe(Math.ceil((1 + dry.release) * rate));
  });

  it("keeps every single note within the peak and silent by the end", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    for (let pitch = 21; pitch <= 108; pitch++) {
      const samples = renderer.render([noteEvent([pitch], 0, 1)]);
      expect(peakBetween(samples, 0, samples.length / rate)).toBeLessThanOrEqual(renderer.peak);
      expect(samples[samples.length - 1]).toBeCloseTo(0, 3);
    }
    expect(peakBetween(renderer.render([noteEvent([a4], 0, 1)]), 0, 2)).toBeGreaterThan(renderer.peak / 2);
  });

  it("plays a note as loud after a cadence as alone", () => {
    const { afterCadence, alone } = targetPeaks(new ToneRenderer({ sampleRate: rate, reverbLevel: 0 }));
    expect(afterCadence).toBeCloseTo(alone, 4);
  });

  it("plays a note nearly as loud after a cadence with reverb", () => {
    // The gain is the same, but the cadence's reverb tail still sounds faintly under the target,
    // which moves its peak by up to a couple of percent.
    const { afterCadence, alone } = targetPeaks(new ToneRenderer({ sampleRate: rate }));
    expect(Math.abs(afterCadence / alone - 1)).toBeLessThan(0.03);
  });

  it("scales a loud mix down to the ceiling", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    const samples = renderer.render([noteEvent([60, 61, 62, 63, 64, 65, 66, 67], 0, 1)]);
    expect(peakBetween(samples, 0, samples.length / rate)).toBeCloseTo(toneCeiling, 4);
  });

  it("renders silence for empty input", () => {
    const samples = new ToneRenderer({ sampleRate: rate }).render([]);
    expect(samples.every((sample) => sample === 0)).toBe(true);
  });

  it("keeps a sustained note's amplitude while a normal note decays", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    const sustained = renderer.render([noteEvent([a4], 0, 3, 1, true)]);
    expect(rmsBetween(sustained, 2.4, 2.9) / rmsBetween(sustained, 1, 1.5)).toBeCloseTo(1, 2);
    const struck = renderer.render([noteEvent([a4], 0, 3)]);
    expect(rmsBetween(struck, 2.4, 2.9) / rmsBetween(struck, 0.1, 0.5)).toBeLessThan(0.2);
  });

  it("scales a note by its level", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    const samples = renderer.render([noteEvent([a4], 0, 0.5), noteEvent([a4], 1, 0.5, 0.5)]);
    expect(peakBetween(samples, 1, 1.1) / peakBetween(samples, 0, 0.1)).toBeCloseTo(0.5, 1);
  });

  it("omits partials above the Nyquist frequency", () => {
    const render = (harmonics: number[]) =>
      new ToneRenderer({
        sampleRate: 1_000,
        harmonics,
        peak: 1,
        inharmonicity: 0,
        spectralCutoff: Infinity,
        unisonDetune: 0,
        hammerLevel: 0,
        reverbLevel: 0,
      }).render([noteEvent([81], 0, 0.5)]);
    const samples = render([1, 1]);
    const fundamentalOnly = render([1]);
    expect(Array.from(samples, (sample) => sample * 2)).toEqual(
      Array.from(fundamentalOnly).map((sample) => expect.closeTo(sample, 5)),
    );
  });

  it("decays upper partials faster than the fundamental", () => {
    const samples = plainRenderer().render([noteEvent([a3], 0, 2)]);
    expect(fourthToFundamental(samples, 1, 1.2)).toBeLessThan(0.2 * fourthToFundamental(samples, 0.05, 0.25));
  });

  it("keeps a sustained note's spectrum", () => {
    const samples = plainRenderer().render([noteEvent([a3], 0, 2, 1, true)]);
    expect(fourthToFundamental(samples, 1, 1.2)).toBeCloseTo(fourthToFundamental(samples, 0.05, 0.25), 2);
  });

  it("stretches upper partials sharp with inharmonicity", () => {
    const inharmonicity = 1e-3;
    const samples = plainRenderer(inharmonicity).render([noteEvent([a2], 0, 1)]);
    const stretched = 8 * 110 * Math.sqrt((1 + inharmonicity * 64) / (1 + inharmonicity));
    expect(magnitude(samples, stretched, 0, 0.5)).toBeGreaterThan(3 * magnitude(samples, 880, 0, 0.5));
  });

  it("gives treble notes weaker overtones than bass notes", () => {
    const renderer = plainRenderer();
    const secondToFundamental = (pitch: Pitch) => {
      const samples = renderer.render([noteEvent([pitch], 0, 0.5)]);
      const fundamental = frequency(pitch);
      return magnitude(samples, 2 * fundamental, 0.05, 0.25) / magnitude(samples, fundamental, 0.05, 0.25);
    };
    expect(secondToFundamental(81)).toBeLessThan(0.9 * secondToFundamental(a2));
  });

  it("adds the same hammer noise every time, only at the onset", () => {
    const note = [noteEvent([a4], 0.25, 0.5)];
    const renderer = new ToneRenderer({ sampleRate: rate, reverbLevel: 0 });
    const withHammer = renderer.render(note);
    expect(withHammer).toEqual(renderer.render(note));

    const withoutHammer = new ToneRenderer({ sampleRate: rate, hammerLevel: 0, reverbLevel: 0 }).render(note);
    const onset = Math.trunc(0.25 * rate);
    const hammerEnd = onset + Math.trunc(renderer.hammerDuration * rate);
    expect(withHammer.slice(onset, hammerEnd)).not.toEqual(withoutHammer.slice(onset, hammerEnd));
    expect(withHammer.slice(0, onset)).toEqual(withoutHammer.slice(0, onset));
    expect(withHammer.slice(hammerEnd)).toEqual(withoutHammer.slice(hammerEnd));
  });

  it("makes the hammer noise rise and fall smoothly", () => {
    const note = [noteEvent([a4], 0.25, 0.5)];
    const withHammer = new ToneRenderer({ sampleRate: rate, reverbLevel: 0 }).render(note);
    const withoutHammer = new ToneRenderer({ sampleRate: rate, hammerLevel: 0, reverbLevel: 0 }).render(note);
    const hammer = withHammer.map((sample, index) => sample - withoutHammer[index]);
    const onset = Math.trunc(0.25 * rate);
    expect(Math.abs(hammer[onset])).toBeLessThan(1e-7);
    const peak = (samples: Float32Array) => samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);
    const rise = Math.trunc((new ToneRenderer().hammerDuration * rate) / 12);
    expect(peak(hammer.slice(onset, onset + rise))).toBeLessThan(0.1 * peak(hammer));
    expect(peak(hammer)).toBeLessThan(0.1 * peak(withoutHammer));
  });

  it("lets the reverb ring after the release and fade before the end", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    const samples = renderer.render([noteEvent([a4], 0, 0.5)]);
    const releaseEnd = 0.5 + renderer.release;
    expect(rmsBetween(samples, releaseEnd + 0.05, releaseEnd + 0.3)).toBeGreaterThan(1e-3);
    const end = samples.length / rate;
    expect(rmsBetween(samples, end - 0.1, end)).toBeLessThan(1e-3);
  });

  it("beats unison strings but keeps sustained notes steady", () => {
    const renderer = new ToneRenderer({
      sampleRate: rate,
      harmonics: [1],
      decay: 0,
      unisonDetune: 20,
      unisonPartials: 1,
      hammerLevel: 0,
      reverbLevel: 0,
    });
    const nullToStart = (isSustained: boolean) => {
      const samples = renderer.render([noteEvent([a4], 0, 0.5, 1, isSustained)]);
      return rmsBetween(samples, 0.09, 0.105) / rmsBetween(samples, 0.01, 0.025);
    };
    expect(nullToStart(false)).toBeLessThan(0.2);
    expect(nullToStart(true)).toBeCloseTo(1, 1);
  });
});
