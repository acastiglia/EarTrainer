import { describe, expect, it, vi } from "vitest";
import { PianoSamples, RecordedNote, pianoSampleFiles } from "../../src/core";
import { loadPianoSamples, usePianoSamplesWhenLoaded } from "../../src/app/pianoSampleLoader";
import type { DecodeAudio, FetchFile } from "../../src/app/pianoSampleLoader";

/** Serves each file's name as its bytes, so the fake decoder knows which file it got. */
function fakeFetch(failing?: string): FetchFile & { urls: string[] } {
  const urls: string[] = [];
  const fetchFile = async (url: string) => {
    urls.push(url);
    const ok = !url.endsWith(`/${failing}.m4a`);
    return { ok, status: ok ? 200 : 404, arrayBuffer: async () => new TextEncoder().encode(url).buffer as ArrayBuffer };
  };
  return Object.assign(fetchFile, { urls });
}

/** Decodes to two channels: a ramp whose peak is the file's position in the manifest, and noise. */
const fakeDecode: DecodeAudio = async (data) => {
  const url = new TextDecoder().decode(data);
  const position = pianoSampleFiles.findIndex(({ name }) => url.endsWith(`/${name}.m4a`)) + 1;
  const channels = [Float32Array.of(0, position / 2, position), Float32Array.of(9, 9, 9)];
  return { sampleRate: 48_000, getChannelData: (channel: number) => channels[channel] };
};

describe("loadPianoSamples", () => {
  it("fetches every sample file under the base URL", async () => {
    const fetchFile = fakeFetch();
    await loadPianoSamples("/EarTrainer/", fetchFile, fakeDecode);
    expect(fetchFile.urls).toEqual(pianoSampleFiles.map(({ name }) => `/EarTrainer/samples/piano/${name}.m4a`));
  });

  it("builds a note per file from its first channel and sample rate", async () => {
    const samples = await loadPianoSamples("/", fakeFetch(), fakeDecode);
    expect(samples.notes.map((note) => note.pitch)).toEqual(pianoSampleFiles.map((file) => file.pitch));
    for (const note of samples.notes) {
      expect(note.sampleRate).toBe(48_000);
      expect(Array.from(note.samples)).toEqual([0, 0.5, 1]);
    }
  });

  it("rejects when a file fails to load", async () => {
    await expect(loadPianoSamples("/", fakeFetch("Ds4"), fakeDecode)).rejects.toThrow("/samples/piano/Ds4.m4a: 404");
  });

  it("rejects when a file fails to decode", async () => {
    const decode: DecodeAudio = async () => {
      throw new Error("EncodingError");
    };
    await expect(loadPianoSamples("/", fakeFetch(), decode)).rejects.toThrow("EncodingError");
  });
});

describe("usePianoSamplesWhenLoaded", () => {
  const samples = new PianoSamples([new RecordedNote(60, 48_000, Float32Array.of(1))]);

  it("hands the loaded samples to the player", async () => {
    const player = { usePianoSamples: vi.fn() };
    const warn = vi.fn();
    await usePianoSamplesWhenLoaded(player, async () => samples, warn);
    expect(player.usePianoSamples).toHaveBeenCalledWith(samples);
    expect(warn).not.toHaveBeenCalled();
  });

  it("warns and leaves the player on the synthesizer when loading fails", async () => {
    const player = { usePianoSamples: vi.fn() };
    const warn = vi.fn();
    const error = new Error("offline");
    await usePianoSamplesWhenLoaded(player, async () => Promise.reject(error), warn);
    expect(player.usePianoSamples).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("synthesizer"), error);
  });
});
