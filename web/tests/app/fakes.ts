import type { NoteEvent, SessionRecord } from "../../src/core";
import type { Player } from "../../src/app/contracts";

export class FakeStorage implements Storage {
  items = new Map<string, string>();
  failWrites = false;

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error("quota exceeded");
    this.items.set(key, value);
  }
}

export class FakePlayer implements Player {
  played: (readonly NoteEvent[])[] = [];
  unlocked = false;

  async unlock(): Promise<void> {
    this.unlocked = true;
  }

  play(events: readonly NoteEvent[]): void {
    this.played.push(events);
  }

  stop(): void {}
}

export function sampleSessionRecord(id: string, correct = 4, count = 5): SessionRecord {
  return {
    id,
    startedAt: "2026-12-19T10:00:00.000Z",
    endedAt: "2026-12-19T10:05:00.000Z",
    exercise: "0.0,4.0,7.0|cadence|every|oneOctave",
    settings: {
      noteSet: { id: "doMiSol", title: "Do, Mi, Sol", notes: [{ degree: 0, octave: 0 }, { degree: 4, octave: 0 }, { degree: 7, octave: 0 }] },
      context: "cadence",
      cadenceFrequency: "every",
      keyboardRange: "oneOctave",
      questionCount: count,
      playKeyArpeggio: false,
    },
    answers: Array.from({ length: count }, (_, index) => ({
      key: 0,
      degree: 4,
      octave: 0,
      answered: index < correct ? 4 : 7,
      replays: 0,
      seconds: 1.5,
    })),
    endedEarly: false,
  };
}
