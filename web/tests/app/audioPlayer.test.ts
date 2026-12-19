import { afterEach, describe, expect, it, vi } from "vitest";
import { ToneRenderer, noteEvent } from "../../src/core";
import { AudioPlayer } from "../../src/app/audioPlayer";

class FakeSource {
  buffer: unknown;
  started = false;
  stopped = false;
  connect = vi.fn();
  start() {
    this.started = true;
  }
  stop() {
    this.stopped = true;
  }
}

class FakeContext {
  state = "suspended";
  destination = {};
  sources: FakeSource[] = [];
  bufferLengths: number[] = [];
  bufferRates: number[] = [];
  resume = vi.fn(async () => {
    this.state = "running";
  });
  createBuffer(_channels: number, length: number, sampleRate: number) {
    this.bufferLengths.push(length);
    this.bufferRates.push(sampleRate);
    const data = new Float32Array(length);
    return { getChannelData: () => data };
  }
  createBufferSource() {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
}

function makePlayer() {
  const context = new FakeContext();
  const factory = vi.fn(() => context as unknown as AudioContext);
  return { context, factory, player: new AudioPlayer(factory) };
}

const events = [noteEvent([60], 0, 0.5)];

afterEach(() => vi.unstubAllGlobals());

describe("AudioPlayer", () => {
  it("creates the context only on unlock and resumes it when suspended", async () => {
    const { context, factory, player } = makePlayer();
    expect(factory).not.toHaveBeenCalled();
    await player.unlock();
    await player.unlock();
    expect(factory).toHaveBeenCalledTimes(1);
    expect(context.resume).toHaveBeenCalledTimes(1);
  });

  it("sets the playback audio session type when available", async () => {
    const audioSession = { type: "auto" };
    vi.stubGlobal("navigator", { audioSession });
    await makePlayer().player.unlock();
    expect(audioSession.type).toBe("playback");
  });

  it("unlocks when the audio session API is missing", async () => {
    vi.stubGlobal("navigator", {});
    await expect(makePlayer().player.unlock()).resolves.toBeUndefined();
  });

  it("renders events into a buffer at the renderer sample rate and plays it", async () => {
    const { context, player } = makePlayer();
    await player.unlock();
    player.play(events);
    const renderer = new ToneRenderer();
    expect(context.bufferLengths).toEqual([renderer.render(events).length]);
    expect(context.bufferRates).toEqual([renderer.sampleRate]);
    expect(context.sources[0].started).toBe(true);
  });

  it("stops the previous source when playing again", async () => {
    const { context, player } = makePlayer();
    await player.unlock();
    player.play(events);
    player.play(events);
    expect(context.sources[0].stopped).toBe(true);
    expect(context.sources[1].stopped).toBe(false);
  });

  it("stops the current source", async () => {
    const { context, player } = makePlayer();
    await player.unlock();
    player.play(events);
    player.stop();
    expect(context.sources[0].stopped).toBe(true);
  });

  it("ignores play before unlock", async () => {
    const { context, player } = makePlayer();
    player.play(events);
    await player.unlock();
    expect(context.sources).toHaveLength(0);
  });
});
