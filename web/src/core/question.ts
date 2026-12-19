import { arpeggioEvents } from "./arpeggio";
import { cadenceEvents } from "./cadence";
import { droneEvents, droneHold } from "./drone";
import { Key, degreeOf, pitchOf } from "./key";
import { KeyContext } from "./keyContext";
import { NoteEvent, noteEvent, noteEventEnd, shiftedEvent } from "./noteEvent";
import { Pitch, transposed } from "./pitch";
import { resolutionPitches } from "./resolution";
import { ScaleDegree } from "./scaleDegree";

export class Question {
  constructor(
    readonly key: Key,
    readonly degree: ScaleDegree,
    readonly id: string = crypto.randomUUID(),
    /** Octaves above the tonic's octave; 1 asks for the upper do in Do, Mi, Sol, Do. */
    readonly octave = 0,
  ) {}

  get target(): Pitch {
    return transposed(pitchOf(this.key, this.degree), 12 * this.octave);
  }

  get resolution(): Pitch[] {
    return resolutionPitches(this.target, this.key);
  }

  isCorrect(pitch: Pitch): boolean {
    return degreeOf(this.key, pitch) === this.degree;
  }

  contextEvents(context: KeyContext, noteDuration: number): NoteEvent[] {
    switch (context) {
      case "cadence":
        return cadenceEvents(this.key, noteDuration);
      case "drone":
        return droneEvents(this.key, 0, 4 * noteDuration);
    }
  }

  targetEvents(context: KeyContext, noteDuration: number): NoteEvent[] {
    const target = this.targetNote(0, noteDuration);
    switch (context) {
      case "cadence":
        return [target];
      case "drone":
        return [target, ...droneEvents(this.key, 0, noteEventEnd(target) + droneHold)];
    }
  }

  /**
   * The context, a rest of one `noteDuration` (cadence) or two (drone), then the target.
   *
   * With `withArpeggio`, the I arpeggio comes first, after the context and a rest of one
   * `noteDuration`, and the whole prompt follows it after another rest, so the arpeggio's last
   * note doesn't lead straight into the target. With a drone, which keeps sounding throughout,
   * the prompt after the arpeggio is the drone alone for two `noteDuration`s, then the target.
   */
  promptEvents(context: KeyContext, noteDuration: number, withArpeggio = false): NoteEvent[] {
    const arpeggio = withArpeggio ? this.arpeggioPromptEvents(context, noteDuration) : [];
    const promptStart = arpeggio.length > 0 ? Math.max(...arpeggio.map(noteEventEnd)) + noteDuration : 0;
    switch (context) {
      case "cadence": {
        const cadence = this.contextEvents("cadence", noteDuration);
        const last = cadence[cadence.length - 1];
        const targetStart = promptStart + (last ? noteEventEnd(last) : 0) + noteDuration;
        const introduction = withArpeggio ? [...cadence, ...arpeggio] : [];
        return [
          ...introduction,
          ...cadence.map((event) => shiftedEvent(event, promptStart)),
          this.targetNote(targetStart, noteDuration),
        ];
      }
      case "drone": {
        const target = this.targetNote(promptStart + 2 * noteDuration, noteDuration);
        return [...droneEvents(this.key, 0, noteEventEnd(target) + droneHold), ...arpeggio, target];
      }
    }
  }

  /** The I arpeggio as placed in a prompt `withArpeggio`: where the target would start without it. */
  arpeggioPromptEvents(context: KeyContext, noteDuration: number): NoteEvent[] {
    let start: number;
    switch (context) {
      case "cadence": {
        const last = this.contextEvents("cadence", noteDuration).at(-1);
        start = (last ? noteEventEnd(last) : 0) + noteDuration;
        break;
      }
      case "drone":
        start = 2 * noteDuration;
        break;
    }
    return arpeggioEvents(this.key, noteDuration).map((event) => shiftedEvent(event, start));
  }

  resolutionEvents(context: KeyContext, noteDuration: number): NoteEvent[] {
    const pitches = this.resolution;
    const notes = pitches.map((pitch, index) => {
      const isLast = index === pitches.length - 1;
      return noteEvent([pitch], index * noteDuration, isLast ? 2 * noteDuration : noteDuration);
    });
    switch (context) {
      case "cadence":
        return notes;
      case "drone": {
        const last = notes[notes.length - 1];
        return [...notes, ...droneEvents(this.key, 0, last ? noteEventEnd(last) : 0)];
      }
    }
  }

  private targetNote(start: number, noteDuration: number): NoteEvent {
    return noteEvent([this.target], start, 1.5 * noteDuration);
  }
}
