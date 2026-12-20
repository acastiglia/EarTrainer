import { levelExercise, upgradedSessionRecord } from "../../src/core";
import type { Level, NoteEvent, ScaleDegree, SessionRecord, SessionRecordVersion1 } from "../../src/core";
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

/** A Do, Mi, Sol session as stored before attempts. */
export function sampleSessionRecordVersion1(id: string, correct = 4, count = 5): SessionRecordVersion1 {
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

export function sampleSessionRecord(id: string, correct = 4, count = 5): SessionRecord {
  return upgradedSessionRecord(sampleSessionRecordVersion1(id, correct, count));
}

/** A session of the level's exercise whose first `wrong` answers are wrong, cycling through the level's notes. */
export function levelSessionRecord(id: string, level: Level, startedAt: string, count = 20, wrong = 0): SessionRecord {
  const { title, notes } = level.noteSet;
  return upgradedSessionRecord({
    id,
    startedAt,
    endedAt: startedAt,
    exercise: levelExercise(level),
    settings: {
      noteSet: { id: level.id, title, notes: [...notes] },
      context: level.context,
      cadenceFrequency: level.cadenceFrequency,
      keyboardRange: "oneOctave",
      questionCount: count,
      playKeyArpeggio: false,
      level: level.id,
    },
    answers: Array.from({ length: count }, (_, index) => {
      const { degree, octave } = notes[index % notes.length];
      const answered = (index < wrong ? (degree + 1) % 12 : degree) as ScaleDegree;
      return { key: 0, degree, octave, answered, replays: 0, seconds: 1 };
    }),
    endedEarly: false,
  });
}

/** Three sessions of the level, all correct, on two days: enough to pass it. */
export function passingSessions(level: Level): SessionRecord[] {
  return [
    levelSessionRecord(`${level.id}-a`, level, "2026-12-18T09:00:00.000Z"),
    levelSessionRecord(`${level.id}-b`, level, "2026-12-19T09:00:00.000Z"),
    levelSessionRecord(`${level.id}-c`, level, "2026-12-19T10:00:00.000Z"),
  ];
}
