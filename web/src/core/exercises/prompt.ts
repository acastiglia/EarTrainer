import { arpeggioEvents } from "../arpeggio";
import { cadenceEvents } from "../cadence";
import { droneEvents, droneHold } from "../drone";
import type { Key } from "../key";
import type { KeyContext } from "../keyContext";
import { noteEventEnd, shiftedEvent } from "../noteEvent";
import type { NoteEvent } from "../noteEvent";
import type { PromptOptions } from "./exerciseType";

const lastEnd = (events: readonly NoteEvent[]): number => Math.max(0, ...events.map(noteEventEnd));

/** The key's context on its own, as the Replay Key button plays it; a drone lasts as long as the cadence. */
export function contextEvents(key: Key, context: KeyContext, noteDuration: number): NoteEvent[] {
  switch (context) {
    case "cadence":
      return cadenceEvents(key, noteDuration);
    case "drone":
      return droneEvents(key, 0, 4 * noteDuration);
  }
}

/** With a drone, `notes` over a drone from 0 until `hold` seconds after they end; with a cadence, `notes` alone. */
export function withDrone(key: Key, context: KeyContext, notes: readonly NoteEvent[], hold: number): NoteEvent[] {
  switch (context) {
    case "cadence":
      return [...notes];
    case "drone":
      return [...notes, ...droneEvents(key, 0, lastEnd(notes) + hold)];
  }
}

/** The I arpeggio as placed in a prompt `withArpeggio`: where the item would start without it. */
export function arpeggioPromptEvents(key: Key, context: KeyContext, noteDuration: number): NoteEvent[] {
  let start: number;
  switch (context) {
    case "cadence": {
      const last = cadenceEvents(key, noteDuration).at(-1);
      start = (last ? noteEventEnd(last) : 0) + noteDuration;
      break;
    }
    case "drone":
      start = 2 * noteDuration;
      break;
  }
  return arpeggioEvents(key, noteDuration).map((event) => shiftedEvent(event, start));
}

/**
 * The context, a rest of one `noteDuration` (cadence) or two (drone), then `notes`, which are timed from 0.
 *
 * With `withArpeggio`, the I arpeggio comes first, after the context and a rest of one
 * `noteDuration`, and the whole prompt follows it after another rest, so the arpeggio's last
 * note doesn't lead straight into the notes. With a drone, which keeps sounding throughout,
 * the prompt after the arpeggio is the drone alone for two `noteDuration`s, then the notes,
 * and the drone is held `droneHold` after them.
 */
export function promptEvents(key: Key, context: KeyContext, notes: readonly NoteEvent[], options: PromptOptions): NoteEvent[] {
  const { noteDuration, withArpeggio } = options;
  const arpeggio = withArpeggio ? arpeggioPromptEvents(key, context, noteDuration) : [];
  const promptStart = arpeggio.length > 0 ? Math.max(...arpeggio.map(noteEventEnd)) + noteDuration : 0;
  switch (context) {
    case "cadence": {
      const cadence = cadenceEvents(key, noteDuration);
      const last = cadence[cadence.length - 1];
      const notesStart = promptStart + (last ? noteEventEnd(last) : 0) + noteDuration;
      const introduction = withArpeggio ? [...cadence, ...arpeggio] : [];
      return [
        ...introduction,
        ...cadence.map((event) => shiftedEvent(event, promptStart)),
        ...notes.map((event) => shiftedEvent(event, notesStart)),
      ];
    }
    case "drone": {
      const shifted = notes.map((event) => shiftedEvent(event, promptStart + 2 * noteDuration));
      return [...droneEvents(key, 0, lastEnd(shifted) + droneHold), ...arpeggio, ...shifted];
    }
  }
}
