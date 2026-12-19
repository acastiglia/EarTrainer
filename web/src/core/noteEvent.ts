import { Pitch } from "./pitch";

export interface NoteEvent {
  pitches: Pitch[];
  start: number;
  duration: number;
  level: number;
  isSustained: boolean;
}

export function noteEvent(
  pitches: Pitch[],
  start: number,
  duration: number,
  level = 1,
  isSustained = false,
): NoteEvent {
  return { pitches, start, duration, level, isSustained };
}

export function noteEventEnd(event: NoteEvent): number {
  return event.start + event.duration;
}
