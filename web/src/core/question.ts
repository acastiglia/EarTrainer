import { cadenceEvents } from "./cadence";
import { droneEvents, droneHold } from "./drone";
import { Key, degreeOf, pitchOf } from "./key";
import { KeyContext } from "./keyContext";
import { NoteEvent, noteEvent, noteEventEnd } from "./noteEvent";
import { Pitch } from "./pitch";
import { resolutionPitches } from "./resolution";
import { ScaleDegree } from "./scaleDegree";

export class Question {
  constructor(
    readonly key: Key,
    readonly degree: ScaleDegree,
    readonly id: string = crypto.randomUUID(),
  ) {}

  get target(): Pitch {
    return pitchOf(this.key, this.degree);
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

  promptEvents(context: KeyContext, noteDuration: number): NoteEvent[] {
    switch (context) {
      case "cadence": {
        const cadence = this.contextEvents("cadence", noteDuration);
        const last = cadence[cadence.length - 1];
        const targetStart = (last ? noteEventEnd(last) : 0) + noteDuration;
        return [...cadence, this.targetNote(targetStart, noteDuration)];
      }
      case "drone": {
        const target = this.targetNote(2 * noteDuration, noteDuration);
        return [...droneEvents(this.key, 0, noteEventEnd(target) + droneHold), target];
      }
    }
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
