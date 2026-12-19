import { PianoSamples, RecordedNote, pianoSampleFiles } from "../core";

/** The parts of `fetch` the loader uses. */
export type FetchFile = (url: string) => Promise<Pick<Response, "ok" | "status" | "arrayBuffer">>;

/** The parts of a decoded `AudioBuffer` the loader uses. */
export type DecodedAudio = Pick<AudioBuffer, "sampleRate" | "getChannelData">;

export type DecodeAudio = (data: ArrayBuffer) => Promise<DecodedAudio>;

/** Decodes with an offline context, which needs no user gesture to run. */
export function decodeOffline(): DecodeAudio {
  const context = new OfflineAudioContext(1, 1, 48_000);
  return (data) => context.decodeAudioData(data);
}

/**
 * Fetches and decodes every bundled piano sample under `baseUrl` (the site root, ending in "/")
 * and builds the bank from their first channels. Rejects if any file fails.
 */
export async function loadPianoSamples(
  baseUrl: string,
  fetchFile: FetchFile = (url) => fetch(url),
  decode: DecodeAudio = decodeOffline(),
): Promise<PianoSamples> {
  const notes = await Promise.all(
    pianoSampleFiles.map(async ({ name, pitch }) => {
      const url = `${baseUrl}samples/piano/${name}.m4a`;
      const response = await fetchFile(url);
      if (!response.ok) throw new Error(`Couldn't load ${url}: ${response.status}`);
      const audio = await decode(await response.arrayBuffer());
      return new RecordedNote(pitch, audio.sampleRate, audio.getChannelData(0));
    }),
  );
  return new PianoSamples(notes);
}

/** Hands the samples to `player` once `load` finishes; if it fails, warns and leaves the player on the synthesizer. */
export async function usePianoSamplesWhenLoaded(
  player: { usePianoSamples(samples: PianoSamples): void },
  load: () => Promise<PianoSamples>,
  warn: (message: string, error: unknown) => void = console.warn,
): Promise<void> {
  try {
    player.usePianoSamples(await load());
  } catch (error) {
    warn("Piano samples didn't load, so the synthesizer will play instead.", error);
  }
}
