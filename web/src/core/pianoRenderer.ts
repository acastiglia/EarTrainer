import { NoteEvent } from "./noteEvent";
import { PianoSamples } from "./pianoSamples";
import { Pitch, frequency } from "./pitch";
import { ToneRenderer } from "./toneRenderer";

/**
 * Renders note events to mono PCM by playing recorded piano notes.
 *
 * Each struck pitch plays the nearest recorded note, resampled to the pitch's frequency. It holds
 * while the event lasts, then fades out linearly over `release`, and stops early if the recording ends.
 * Sustained notes, such as a drone, come from `synth`, which also sets the sample rate, the fixed
 * gain, the ceiling and the reverb, so a recorded note at level 1 is as loud as a synthesized one.
 */
export class PianoRenderer {
  constructor(
    readonly samples: PianoSamples,
    readonly synth = new ToneRenderer(),
    /** Seconds a struck note takes to fade out after its event ends. */
    readonly release = 0.25,
  ) {}

  get sampleRate(): number {
    return this.synth.sampleRate;
  }

  /** The recordings are tuned to A = 440 Hz; other values of `concertA` retune them. */
  render(events: NoteEvent[], concertA = 440): Float32Array {
    const mix = this.synth.silentMix(events, Math.max(this.release, this.synth.release));
    if (mix.length === 0) return new Float32Array(0);

    for (const event of events) {
      for (const pitch of event.pitches) {
        if (event.isSustained) {
          this.synth.addNote(pitch, event, concertA, mix);
        } else {
          this.addRecordedNote(pitch, event, concertA, mix);
        }
      }
    }
    return this.synth.finished(mix);
  }

  /** The nearest recording, read with linear interpolation at the rate that turns its pitch into `pitch`. */
  private addRecordedNote(pitch: Pitch, event: NoteEvent, concertA: number, mix: Float64Array): void {
    const note = this.samples.nearest(pitch);
    if (!note) return;
    const first = Math.trunc(event.start * this.sampleRate);
    const held = Math.trunc(event.duration * this.sampleRate);
    const releaseLength = this.release * this.sampleRate;
    const count = Math.min(held + Math.trunc(releaseLength), mix.length - first);
    const step = (frequency(pitch, concertA) / frequency(note.pitch)) * (note.sampleRate / this.sampleRate);

    for (let offset = 0; offset < count; offset++) {
      const position = offset * step;
      const index = Math.trunc(position);
      if (index + 1 >= note.samples.length) return;
      const fraction = position - index;
      const current = note.samples[index];
      const sample = current + (note.samples[index + 1] - current) * fraction;
      const fade = offset < held ? 1 : Math.max(0, 1 - (offset - held) / releaseLength);
      mix[first + offset] += event.level * fade * sample;
    }
  }
}
