import { describe, expect, it } from "vitest";
import { ToneRenderer, a4, cadenceEvents, middleC, noteEvent, toneCeiling } from "../src/core";

const rate = 8_000;

function peakBetween(samples: Float32Array, from: number, to: number): number {
  return samples.slice(Math.trunc(from * rate), Math.trunc(to * rate)).reduce((max, s) => Math.max(max, Math.abs(s)), 0);
}

describe("ToneRenderer", () => {
  it("covers the events plus the release", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    const samples = renderer.render([noteEvent([a4], 0, 0.5), noteEvent([middleC], 0.5, 0.5)]);
    expect(samples.length).toBe(Math.ceil((1 + renderer.release) * rate));
  });

  it("keeps a single note within the peak and releases it by the end", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    const samples = renderer.render([noteEvent([a4], 0, 1)]);
    const maxAmplitude = peakBetween(samples, 0, 2);
    expect(maxAmplitude).toBeLessThanOrEqual(renderer.peak);
    expect(maxAmplitude).toBeGreaterThan(renderer.peak / 2);
    expect(samples[samples.length - 1]).toBeCloseTo(0, 3);
  });

  it("plays a note as loud after a cadence as alone", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    const afterCadence = renderer.render([...cadenceEvents(0, 0.6), noteEvent([67], 3, 0.9)]);
    const alone = renderer.render([noteEvent([67], 0, 0.9)]);
    expect(peakBetween(afterCadence, 3, 3.5)).toBeCloseTo(peakBetween(alone, 0, 0.5), 4);
  });

  it("scales a loud mix down to the ceiling", () => {
    const renderer = new ToneRenderer({ sampleRate: rate });
    const samples = renderer.render([noteEvent([60, 61, 62, 63, 64, 65, 66, 67], 0, 1)]);
    expect(peakBetween(samples, 0, 2)).toBeCloseTo(toneCeiling, 4);
  });

  it("renders silence for empty input", () => {
    const samples = new ToneRenderer({ sampleRate: rate }).render([]);
    expect(samples.every((sample) => sample === 0)).toBe(true);
  });

  it("keeps a sustained note's amplitude while a normal note decays", () => {
    const renderer = new ToneRenderer({ sampleRate: rate, peak: 1 });
    const lateToEarlyRatio = (isSustained: boolean) => {
      const samples = renderer.render([noteEvent([a4], 0, 3, 1, isSustained)]);
      return peakBetween(samples, 2.5, 2.9) / peakBetween(samples, 0.1, 0.5);
    };
    expect(lateToEarlyRatio(true)).toBeCloseTo(1, 1);
    expect(lateToEarlyRatio(false)).toBeLessThan(0.2);
  });

  it("scales a note by its level", () => {
    const renderer = new ToneRenderer({ sampleRate: rate, peak: 1 });
    const samples = renderer.render([noteEvent([a4], 0, 0.5), noteEvent([a4], 1, 0.5, 0.5)]);
    expect(peakBetween(samples, 1, 1.1) / peakBetween(samples, 0, 0.1)).toBeCloseTo(0.5, 1);
  });

  it("omits partials above the Nyquist frequency", () => {
    const renderer = new ToneRenderer({ sampleRate: 1_000, harmonics: [1, 1], peak: 1 });
    const samples = renderer.render([noteEvent([81], 0, 0.5)]);
    const fundamentalOnly = new ToneRenderer({ sampleRate: 1_000, harmonics: [1], peak: 1 }).render([noteEvent([81], 0, 0.5)]);
    expect(Array.from(samples, (sample) => sample * 2)).toEqual(
      Array.from(fundamentalOnly).map((sample) => expect.closeTo(sample, 5)),
    );
  });
});
