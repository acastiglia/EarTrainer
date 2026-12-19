import { Pitch, pitchName } from "./pitch";

/** Samples below this fraction of the peak count as leading silence. */
const onsetThreshold = 0.02;
/** Seconds kept before the onset, so the attack isn't cut. */
const preroll = 0.001;

/** One recorded piano note, ready to play: it starts just before its onset and peaks at 1. */
export class RecordedNote {
  readonly samples: Float32Array;

  /**
   * Trims the leading silence of `samples` and normalizes them to a peak of 1.
   * A silent recording leaves no samples.
   */
  constructor(
    readonly pitch: Pitch,
    readonly sampleRate: number,
    samples: Float32Array,
  ) {
    let peak = 0;
    for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
    const onset = samples.findIndex((sample) => Math.abs(sample) > onsetThreshold * peak);
    if (peak === 0 || onset < 0) {
      this.samples = new Float32Array(0);
      return;
    }
    const start = Math.max(0, onset - Math.round(preroll * sampleRate));
    this.samples = samples.slice(start).map((sample) => sample / peak);
  }
}

/** A recorded file of the bundled piano samples and the pitch it holds. */
export interface PianoSampleFile {
  /** The file name without its extension, such as "A2" or "Ds3". */
  name: string;
  pitch: Pitch;
}

/**
 * The bundled samples, every minor third from A2 to C7, so no note is repitched by more than a semitone.
 * Both apps load `<name>.m4a` for each.
 */
export const pianoSampleFiles: readonly PianoSampleFile[] = Array.from({ length: 18 }, (_, index) => {
  const pitch = 45 + 3 * index;
  return { name: pitchName(pitch).replace("♯", "s"), pitch };
});

/** Recorded piano notes, from which `PianoRenderer` plays the nearest to each pitch. */
export class PianoSamples {
  /** Sorted from lowest to highest. */
  readonly notes: readonly RecordedNote[];

  constructor(notes: readonly RecordedNote[]) {
    this.notes = [...notes].sort((a, b) => a.pitch - b.pitch);
  }

  /** The recorded note closest to `pitch`, the lower of two equally close; undefined if there are none. */
  nearest(pitch: Pitch): RecordedNote | undefined {
    const distance = (note: RecordedNote) => Math.abs(note.pitch - pitch);
    let nearest: RecordedNote | undefined;
    for (const note of this.notes) {
      if (nearest && distance(nearest) <= distance(note)) continue;
      nearest = note;
    }
    return nearest;
  }
}
