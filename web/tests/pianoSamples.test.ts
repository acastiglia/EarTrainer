import { describe, expect, it } from "vitest";
import { PianoSamples, RecordedNote, a4, pianoSampleFiles } from "../src/core";

const note = (pitch: number, sampleRate: number, samples: number[]) =>
  new RecordedNote(pitch, sampleRate, Float32Array.from(samples));

describe("RecordedNote", () => {
  it("trims leading silence to just before the onset and normalizes", () => {
    expect(Array.from(note(a4, 1_000, [0, 0.01, 0, 0.03, 1, -2, 0.5]).samples)).toEqual(
      Array.from(Float32Array.from([0.015, 0.5, -1, 0.25])),
    );
  });

  it("keeps the start when the onset is within the preroll", () => {
    expect(Array.from(note(a4, 4_000, [0, 0.5, -0.25]).samples)).toEqual([0, 1, -0.5]);
  });

  it("leaves no samples for a silent recording", () => {
    expect(note(a4, 1_000, [0, 0, 0]).samples).toHaveLength(0);
    expect(note(a4, 1_000, []).samples).toHaveLength(0);
  });
});

describe("PianoSamples", () => {
  const bank = new PianoSamples([64, 60].map((pitch) => note(pitch, 1_000, [1])));

  it("prefers the lower of two equally close notes", () => {
    expect([60, 61, 62, 63, 64].map((pitch) => bank.nearest(pitch)?.pitch)).toEqual([60, 60, 60, 64, 64]);
  });

  it("uses the ends for pitches out of range", () => {
    expect(bank.nearest(21)?.pitch).toBe(60);
    expect(bank.nearest(108)?.pitch).toBe(64);
  });

  it("has no nearest note when empty", () => {
    expect(new PianoSamples([]).nearest(a4)).toBeUndefined();
  });

  it("lists every minor third from A2 to C7 as the sample files", () => {
    expect(pianoSampleFiles.map((file) => file.name)).toEqual([
      "A2", "C3", "Ds3", "Fs3", "A3", "C4", "Ds4", "Fs4", "A4",
      "C5", "Ds5", "Fs5", "A5", "C6", "Ds6", "Fs6", "A6", "C7",
    ]);
    expect(pianoSampleFiles.map((file) => file.pitch)).toEqual(Array.from({ length: 18 }, (_, index) => 45 + 3 * index));
  });
});
