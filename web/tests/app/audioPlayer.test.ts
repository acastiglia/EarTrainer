import { afterEach, describe, expect, it, vi } from "vitest";
import { PianoRenderer, PianoSamples, RecordedNote, ToneRenderer, noteEvent } from "../../src/core";
import { AudioPlayer } from "../../src/app/audioPlayer";
import type { PageLifecycle } from "../../src/app/audioPlayer";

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

class FakeParam {
  value = 0;
  /** Each scheduled change as [method, value, time]. */
  changes: [string, number, number][] = [];
  setValueAtTime(value: number, time: number) { this.changes.push(["set", value, time]); this.value = value; }
  linearRampToValueAtTime(value: number, time: number) { this.changes.push(["ramp", value, time]); this.value = value; }
  cancelScheduledValues(time: number) { this.changes.push(["cancel", 0, time]); }
}

class FakeNode {
  connections: unknown[] = [];
  constructor(readonly context: FakeContext) {}
  connect(target: unknown) { this.connections.push(target); }
}

class FakeOscillator extends FakeNode {
  frequency = new FakeParam();
  wave: { real: Float32Array; imag: Float32Array } | undefined;
  startedAt: number | undefined;
  stoppedAt: number | undefined;
  setPeriodicWave(wave: { real: Float32Array; imag: Float32Array }) { this.wave = wave; }
  start(time: number) { this.startedAt = time; }
  stop(time: number) { this.stoppedAt = time; }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeLimiter extends FakeNode {
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
}

class FakeContext {
  state = "suspended";
  currentTime = 10;
  oscillators: FakeOscillator[] = [];
  gains: FakeGain[] = [];
  limiters: FakeLimiter[] = [];
  createOscillator() { const node = new FakeOscillator(this); this.oscillators.push(node); return node; }
  createGain() { const node = new FakeGain(this); this.gains.push(node); return node; }
  createDynamicsCompressor() { const node = new FakeLimiter(this); this.limiters.push(node); return node; }
  createPeriodicWave(real: Float32Array, imag: Float32Array) { return { real, imag }; }
  /** Whether resume makes the context run; false models a context iOS leaves stuck. */
  resumes = true;
  destination = {};
  sampleRate = 48_000;
  sources: FakeSource[] = [];
  bufferLengths: number[] = [];
  bufferRates: number[] = [];
  private stateListeners: (() => void)[] = [];
  resume = vi.fn(async () => {
    if (this.resumes) this.state = "running";
  });
  addEventListener(type: string, listener: () => void) {
    if (type === "statechange") this.stateListeners.push(listener);
  }
  /** The browser changing the state, as iOS does on an interruption. */
  changeState(state: string) {
    this.state = state;
    for (const listener of this.stateListeners) listener();
  }
  close = vi.fn(async () => {
    this.state = "closed";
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

class FakePage implements PageLifecycle {
  visibilityState: DocumentVisibilityState = "visible";
  private listeners = new Map<string, (() => void)[]>();
  readonly capturedTypes: string[] = [];
  addEventListener(type: string, listener: () => void, options?: AddEventListenerOptions): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    if (options?.capture) this.capturedTypes.push(type);
  }
  dispatch(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) listener();
  }
}

function makePlayer() {
  // The first context exists up front so tests can hold it; later ones are made on demand.
  const pending = [new FakeContext()];
  const contexts: FakeContext[] = [];
  const factory = vi.fn(() => {
    const created = pending.shift() ?? new FakeContext();
    contexts.push(created);
    return created as unknown as AudioContext;
  });
  const page = new FakePage();
  const session = { type: "auto", state: "active", types: [] as string[] };
  const trackedSession = {
    get type() { return session.type; },
    set type(value: string) { session.type = value; session.types.push(value); },
    get state() { return session.state; },
  };
  const kicks = { count: 0 };
  const player = new AudioPlayer(factory, undefined, page, trackedSession, () => { kicks.count += 1; });
  return { context: pending[0]!, contexts, factory, page, player, session, kicks };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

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

  it("sets the playback audio session type", async () => {
    const { player, session } = makePlayer();
    await player.unlock();
    expect(session.type).toBe("playback");
  });

  it("uses navigator.audioSession when there is one, and unlocks without it", async () => {
    const audioSession = { type: "auto" };
    vi.stubGlobal("navigator", { audioSession });
    await new AudioPlayer(() => new FakeContext() as unknown as AudioContext, undefined, new FakePage()).unlock();
    expect(audioSession.type).toBe("playback");
    vi.stubGlobal("navigator", {});
    await expect(new AudioPlayer(() => new FakeContext() as unknown as AudioContext, undefined, new FakePage()).unlock()).resolves.toBeUndefined();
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

  describe("choosing the instrument", () => {
    const samples = new PianoSamples([new RecordedNote(60, 48_000, Float32Array.of(0, 1, 0.5))]);
    const synthLength = new ToneRenderer().render(events).length;
    const pianoLength = new PianoRenderer(samples).render(events).length;

    it("plays the synthesizer until the piano samples are loaded", async () => {
      const { context, player } = makePlayer();
      await player.unlock();
      player.play(events);
      player.usePianoSamples(samples);
      player.play(events);
      expect(pianoLength).not.toBe(synthLength);
      expect(context.bufferLengths).toEqual([synthLength, pianoLength]);
    });

    it("plays the synthesizer when chosen, even with the samples loaded", async () => {
      const { context, player } = makePlayer();
      await player.unlock();
      player.usePianoSamples(samples);
      player.instrument = "synth";
      player.play(events);
      player.instrument = "piano";
      player.play(events);
      expect(context.bufferLengths).toEqual([synthLength, pianoLength]);
      expect(context.bufferRates).toEqual([44_100, 44_100]);
    });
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

  describe("after the page loses focus", () => {
    it("resumes an interrupted context when playing", async () => {
      const { context, player } = makePlayer();
      await player.unlock();
      context.state = "interrupted";
      player.play(events);
      expect(context.resume).toHaveBeenCalledTimes(2);
      await settle();
      expect(context.state).toBe("running");
      expect(context.sources[0]!.started).toBe(true);
    });

    it("replaces the context on the first gesture after the page was hidden, before the tap plays", async () => {
      const { contexts, page, player } = makePlayer();
      await player.unlock();
      player.play(events);
      const old = contexts[0]!;
      page.visibilityState = "hidden";
      page.dispatch("visibilitychange");
      expect(old.sources[0]!.stopped).toBe(true);
      // iOS may report the old context as running while it plays nothing.
      old.state = "running";
      page.visibilityState = "visible";
      page.dispatch("visibilitychange");
      expect(contexts).toHaveLength(1);
      page.dispatch("touchend");
      expect(contexts).toHaveLength(2);
      expect(old.close).toHaveBeenCalled();
      expect(contexts[1]!.resume).toHaveBeenCalled();
      player.play(events);
      expect(contexts).toHaveLength(2);
      expect(contexts[1]!.sources).toHaveLength(1);
      await settle();
      expect(contexts[1]!.state).toBe("running");
    });

    it("replaces the context after pagehide", async () => {
      const { contexts, page, player } = makePlayer();
      await player.unlock();
      page.dispatch("pagehide");
      player.play(events);
      expect(contexts).toHaveLength(2);
      expect(contexts[1]!.sources).toHaveLength(1);
    });

    it("replaces a context the browser interrupts while the page is showing", async () => {
      const { contexts, page, player } = makePlayer();
      await player.unlock();
      contexts[0]!.changeState("interrupted");
      page.dispatch("pointerup");
      expect(contexts).toHaveLength(2);
      contexts[1]!.changeState("suspended");
      player.play(events);
      expect(contexts).toHaveLength(3);
      expect(contexts[2]!.sources).toHaveLength(1);
    });

    it("leaves a running context alone on gestures", async () => {
      const { contexts, page, player } = makePlayer();
      await player.unlock();
      page.dispatch("pointerup");
      page.dispatch("keydown");
      expect(contexts).toHaveLength(1);
      expect(contexts[0]!.resume).toHaveBeenCalledTimes(1);
    });

    it("listens for gestures in the capture phase, so the context wakes before the tap's handler", () => {
      const { page } = makePlayer();
      expect(page.capturedTypes).toEqual(["pointerup", "touchend", "keydown"]);
    });

    it("does nothing on gestures before unlock", () => {
      const { contexts, page } = makePlayer();
      page.dispatch("pointerup");
      expect(contexts).toHaveLength(0);
    });

    it("replaces a context that won't resume on the next play", async () => {
      const { contexts, player } = makePlayer();
      await player.unlock();
      const stuck = contexts[0]!;
      stuck.state = "interrupted";
      stuck.resumes = false;
      player.play(events);
      await settle();
      expect(contexts).toHaveLength(1);
      player.play(events);
      expect(contexts).toHaveLength(2);
      expect(stuck.close).toHaveBeenCalled();
      const fresh = contexts[1]!;
      expect(fresh.resume).toHaveBeenCalled();
      expect(fresh.sources).toHaveLength(1);
      await settle();
      expect(fresh.state).toBe("running");
    });

    it("restarts on request: stops, replaces the context inside the tap and resumes it", async () => {
      const { contexts, player } = makePlayer();
      await player.unlock();
      player.play(events);
      const restarted = player.restart();
      expect(contexts[0]!.sources[0]!.stopped).toBe(true);
      expect(contexts).toHaveLength(2);
      expect(contexts[0]!.close).toHaveBeenCalled();
      await restarted;
      expect(contexts[1]!.state).toBe("running");
      player.play(events);
      expect(contexts[1]!.sources).toHaveLength(1);
    });

    it("restarting before any sound creates the first context", async () => {
      const { contexts, player } = makePlayer();
      await player.restart();
      expect(contexts).toHaveLength(1);
      expect(contexts[0]!.state).toBe("running");
    });

    it("reactivates the audio session whenever it replaces the context", async () => {
      const { page, player, session, kicks } = makePlayer();
      await player.unlock();
      expect(kicks.count).toBe(0);
      session.types.length = 0;
      page.visibilityState = "hidden";
      page.dispatch("visibilitychange");
      page.visibilityState = "visible";
      page.dispatch("touchend");
      expect(session.types).toEqual(["auto", "playback"]);
      expect(kicks.count).toBe(1);
      await player.restart();
      expect(session.types).toEqual(["auto", "playback", "auto", "playback"]);
      expect(kicks.count).toBe(2);
    });

    it("describes the output's state", async () => {
      const { player } = makePlayer();
      expect(player.status).toBe("not started");
      await player.unlock();
      expect(player.status).toMatch(/^running · \d+ kHz · 1 made · session playback, active$/);
      await player.restart();
      expect(player.status).toContain("2 made");
    });

    it("replaces a closed context when playing", async () => {
      const { contexts, player } = makePlayer();
      await player.unlock();
      contexts[0]!.state = "closed";
      player.play(events);
      expect(contexts).toHaveLength(2);
      expect(contexts[0]!.close).not.toHaveBeenCalled();
      expect(contexts[1]!.sources).toHaveLength(1);
    });

    it("tolerates stopping a source whose context has closed", async () => {
      const { context, player } = makePlayer();
      await player.unlock();
      player.play(events);
      context.sources[0]!.stop = () => {
        throw new Error("InvalidStateError");
      };
      expect(() => player.stop()).not.toThrow();
    });
  });

  describe("the drone", () => {
    const pitches = [36, 43];

    it("sounds an oscillator per pitch, fading in to its level, through the limiter, until stopped", async () => {
      const { context, player } = makePlayer();
      await player.unlock();
      player.startDrone(pitches, 0.35);
      expect(context.oscillators.map((oscillator) => oscillator.frequency.value)).toEqual([65.40639132514966, 97.99885899543733].map((value) => expect.closeTo(value, 9)));
      expect(context.oscillators.every((oscillator) => oscillator.startedAt === 10 && oscillator.stoppedAt === undefined)).toBe(true);
      const gain = context.gains[0]!;
      expect(gain.gain.changes).toEqual([["set", 0, 10], ["ramp", 0.35, 10.05]]);
      expect(context.oscillators[0]!.connections).toEqual([gain]);
      expect(gain.connections).toEqual([context.limiters[0]]);
      player.stopDrone();
      expect(gain.gain.changes.at(-1)).toEqual(["ramp", 0, 10 + new ToneRenderer().release]);
      expect(context.oscillators.every((oscillator) => oscillator.stoppedAt === 10 + new ToneRenderer().release)).toBe(true);
    });

    it("plays the synthesizer's sustained tone, without inharmonicity", async () => {
      const { context, player } = makePlayer();
      await player.unlock();
      player.startDrone([36], 0.35);
      const wave = context.oscillators[0]!.wave!;
      expect([...wave.imag]).toEqual(new ToneRenderer().sustainedHarmonics(36).map((value) => expect.closeTo(value, 6)));
      expect([...wave.real].every((value) => value === 0)).toBe(true);
    });

    it("keeps sounding when notes play or stop", async () => {
      const { context, player } = makePlayer();
      await player.unlock();
      player.startDrone(pitches, 0.35);
      player.play(events);
      player.play(events);
      player.stop();
      expect(context.oscillators.every((oscillator) => oscillator.stoppedAt === undefined)).toBe(true);
      expect(context.sources[0]!.connect).toHaveBeenCalledWith(context.limiters[0]);
      expect(context.limiters).toHaveLength(1);
    });

    it("replaces the drone when another starts", async () => {
      const { context, player } = makePlayer();
      await player.unlock();
      player.startDrone(pitches, 0.35);
      player.startDrone([38, 45], 0.35);
      expect(context.oscillators.slice(0, 2).every((oscillator) => oscillator.stoppedAt !== undefined)).toBe(true);
      expect(context.oscillators.slice(2).every((oscillator) => oscillator.stoppedAt === undefined)).toBe(true);
    });

    it("sounds again on a new context after the page was hidden, on the first gesture", async () => {
      const { contexts, page, player } = makePlayer();
      await player.unlock();
      player.startDrone(pitches, 0.35);
      page.visibilityState = "hidden";
      page.dispatch("visibilitychange");
      expect(contexts[0]!.oscillators.every((oscillator) => oscillator.stoppedAt !== undefined)).toBe(true);
      page.visibilityState = "visible";
      page.dispatch("touchend");
      expect(contexts[1]!.oscillators).toHaveLength(2);
      expect(contexts[1]!.gains[0]!.connections).toEqual([contexts[1]!.limiters[0]]);
    });

    it("sounds again after Restart audio, and not after it was stopped", async () => {
      const { contexts, player } = makePlayer();
      await player.unlock();
      player.startDrone(pitches, 0.35);
      await player.restart();
      expect(contexts[1]!.oscillators).toHaveLength(2);
      player.stopDrone();
      await player.restart();
      expect(contexts[2]!.oscillators).toHaveLength(0);
    });

    it("waits for unlock to sound a drone asked for before it", async () => {
      const { context, player } = makePlayer();
      player.startDrone(pitches, 0.35);
      expect(context.oscillators).toHaveLength(0);
      await player.unlock();
      expect(context.oscillators).toHaveLength(2);
    });
  });
});
