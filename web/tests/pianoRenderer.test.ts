import { describe, expect, it } from "vitest";
import {
  NoteEvent,
  PianoRenderer,
  PianoSamples,
  Pitch,
  RecordedNote,
  ToneRenderer,
  a4,
  cadenceEvents,
  frequency,
  middleC,
  noteEvent,
  toneCeiling,
} from "../src/core";

const rate = 8_000;
const a3 = 57;

/** A decaying sine at `pitch`, standing in for a recording. */
function sineNote(pitch: Pitch, sampleRate = 16_000, seconds = 3, decay = 0.5): RecordedNote {
  const hertz = frequency(pitch);
  const samples = Float32Array.from({ length: Math.trunc(seconds * sampleRate) }, (_, index) => {
    const time = index / sampleRate;
    return Math.sin(2 * Math.PI * hertz * time) * Math.exp(-decay * time);
  });
  return new RecordedNote(pitch, sampleRate, samples);
}

function renderer(notes: RecordedNote[], peak = 0.9, reverbLevel = 0): PianoRenderer {
  return new PianoRenderer(new PianoSamples(notes), new ToneRenderer({ sampleRate: rate, peak, reverbLevel }));
}

const bank = () => [48, 57, 66, 75].map((pitch) => sineNote(pitch));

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

/** The cadence's four voices at level 0.35 can't pass the ceiling at a peak of 0.5, however their peaks line up. */
function targetPeaks(piano: PianoRenderer): { afterCadence: number; alone: number } {
  const afterCadence = piano.render([...cadenceEvents(0, 0.6), noteEvent([67], 3, 0.9)]);
  const alone = piano.render([noteEvent([67], 0, 0.9)]);
  return { afterCadence: peakBetween(afterCadence, 3, 3.5), alone: peakBetween(alone, 0, 0.5) };
}

describe("PianoRenderer", () => {
  it("covers the events, the release and the reverb tail", () => {
    const events = [noteEvent([a4], 0, 0.5), noteEvent([middleC], 0.5, 0.5)];
    const reverberant = renderer(bank(), 0.9, 0.2);
    expect(reverberant.render(events).length).toBe(
      Math.ceil((1 + reverberant.release + reverberant.synth.reverbTime) * rate),
    );
    const dry = renderer(bank());
    expect(dry.render(events).length).toBe(Math.ceil((1 + dry.release) * rate));
  });

  it("renders silence for empty input", () => {
    expect(renderer(bank()).render([]).every((sample) => sample === 0)).toBe(true);
  });

  it("repitches the recording to the target frequency", () => {
    for (const bankRate of [rate, 16_000, 44_100]) {
      const samples = renderer([sineNote(a3, bankRate)]).render([noteEvent([58], 0, 1)]);
      expect(magnitude(samples, frequency(58), 0, 0.5)).toBeGreaterThan(10 * magnitude(samples, frequency(a3), 0, 0.5));
    }
  });

  it("retunes the recording to concert A", () => {
    const samples = renderer([sineNote(a4)]).render([noteEvent([a4], 0, 1)], 415);
    expect(magnitude(samples, 415, 0, 0.5)).toBeGreaterThan(10 * magnitude(samples, 440, 0, 0.5));
  });

  it("plays the nearest recording", () => {
    const samples = renderer([sineNote(57), sineNote(69)]).render([noteEvent([68], 0, 1)]);
    const fromA4 = frequency(68);
    expect(magnitude(samples, fromA4, 0, 0.5)).toBeGreaterThan(10 * magnitude(samples, fromA4 / 2, 0, 0.5));
  });

  it("fades out over the release after the event", () => {
    const piano = renderer([sineNote(a4, 16_000, 3, 0)]);
    const samples = piano.render([noteEvent([a4], 0, 0.5)]);
    const releaseEnd = 0.5 + piano.release;
    expect(rmsBetween(samples, 0.4, 0.5)).toBeCloseTo(rmsBetween(samples, 0.1, 0.2), 2);
    expect(rmsBetween(samples, releaseEnd - 0.05, releaseEnd)).toBeLessThan(0.2 * rmsBetween(samples, 0.4, 0.5));
    expect(samples.length).toBe(Math.ceil(releaseEnd * rate));
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.01);
  });

  it("stops when the recording ends", () => {
    const samples = renderer([sineNote(a4, 16_000, 0.5, 0)]).render([noteEvent([a4], 0, 2)]);
    expect(rmsBetween(samples, 0.4, 0.49)).toBeGreaterThan(0.1);
    expect(samples.slice(Math.trunc(0.5 * rate)).every((sample) => sample === 0)).toBe(true);
  });

  it("peaks at the synth's peak times the note's level", () => {
    const note = [noteEvent([a4], 0, 1, 0.5)];
    expect(Math.abs(peakBetween(renderer(bank()).render(note), 0, 1) - 0.45)).toBeLessThan(0.01);
    expect(peakBetween(renderer(bank(), 0.9, 0.2).render(note), 0, 2)).toBeLessThanOrEqual(0.45);
  });

  it("takes sustained notes from the synth", () => {
    const drone: NoteEvent[] = [noteEvent([48], 0, 1, 0.35, true)];
    for (const reverbLevel of [0, 0.2]) {
      const piano = renderer(bank(), 0.9, reverbLevel);
      const sampled = piano.render(drone);
      const synthesized = piano.synth.render(drone);
      expect(sampled.slice(0, synthesized.length)).toEqual(synthesized);
      if (reverbLevel === 0) expect(sampled.slice(synthesized.length).every((sample) => sample === 0)).toBe(true);
    }
  });

  it("plays a note as loud after a cadence as alone", () => {
    const { afterCadence, alone } = targetPeaks(renderer(bank(), 0.5));
    expect(afterCadence).toBeCloseTo(alone, 6);
  });

  it("plays a note nearly as loud after a cadence with reverb", () => {
    const { afterCadence, alone } = targetPeaks(renderer(bank(), 0.5, 0.2));
    expect(Math.abs(afterCadence / alone - 1)).toBeLessThan(0.03);
  });

  it("scales a loud mix down to the ceiling", () => {
    const samples = renderer([sineNote(middleC, 16_000, 3, 0)]).render([noteEvent([60, 61, 62, 63, 64, 65, 66, 67], 0, 1)]);
    expect(peakBetween(samples, 0, samples.length / rate)).toBeCloseTo(toneCeiling, 4);
  });

  it("renders the same samples every time", () => {
    const piano = renderer(bank(), 0.9, 0.2);
    const events = cadenceEvents(3, 0.6);
    expect(piano.render(events)).toEqual(piano.render(events));
  });

  it("leaves struck notes silent with an empty bank", () => {
    const samples = renderer([]).render([noteEvent([a4], 0, 0.5)]);
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.every((sample) => sample === 0)).toBe(true);
  });
});
