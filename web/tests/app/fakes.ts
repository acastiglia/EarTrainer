import { coreExercises, exerciseIdentityOf, scaleDegrees, upgradedSessionRecord } from "../../src/core";
import type { Lesson, Course, NoteEvent, ScaleDegree, SessionRecord, SessionRecordVersion1 } from "../../src/core";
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

  /** The drone sounding, if any, and every drone started, in order. */
  drone: { pitches: readonly number[]; level: number } | undefined;
  dronesStarted: { pitches: readonly number[]; level: number }[] = [];
  startDrone(pitches: readonly number[], level: number): void {
    this.drone = { pitches: [...pitches], level };
    this.dronesStarted.push(this.drone);
  }
  stopDrone(): void {
    this.drone = undefined;
  }

  status = "running";
  restarts = 0;
  async restart(): Promise<void> {
    this.restarts += 1;
  }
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

/** A session of the lesson's core exercise whose first `wrong` answers are wrong, cycling through the lesson's notes. */
export function lessonSessionRecord(id: string, lesson: Lesson, startedAt: string, count = 20, wrong = 0): SessionRecord {
  const exercise = coreExercises(lesson)[0];
  const { title, notes } = lesson.tones;
  return upgradedSessionRecord({
    id,
    startedAt,
    endedAt: startedAt,
    exercise: exerciseIdentityOf(exercise),
    settings: {
      noteSet: { id: lesson.id, title, notes: [...notes] },
      context: exercise.params.context,
      cadenceFrequency: exercise.params.cadenceFrequency,
      keyboardRange: "oneOctave",
      questionCount: count,
      playKeyArpeggio: false,
      level: lesson.id,
    },
    answers: Array.from({ length: count }, (_, index) => {
      const { degree, octave } = notes[index % notes.length];
      const answered = (index < wrong ? (degree + 1) % 12 : degree) as ScaleDegree;
      return { key: 0, degree, octave, answered, replays: 0, seconds: 1 };
    }),
    endedEarly: false,
  });
}

/** Three sessions of the lesson, all correct, whose last 30 answers are on two days: enough to pass it. */
export function passingSessions(lesson: Lesson): SessionRecord[] {
  return [
    lessonSessionRecord(`${lesson.id}-a`, lesson, "2026-12-18T09:00:00.000Z"),
    lessonSessionRecord(`${lesson.id}-b`, lesson, "2026-12-18T10:00:00.000Z"),
    lessonSessionRecord(`${lesson.id}-c`, lesson, "2026-12-19T09:00:00.000Z"),
  ];
}

/** A second course, for switching: lessons 1 and 2 of Scale degrees under other ids, with only their core exercises. */
export const otherCourse: Course = {
  ...scaleDegrees,
  id: "other",
  title: "Other",
  description: "Another course",
  units: [],
  lessons: scaleDegrees.lessons.slice(0, 2).map((lesson, index) => ({ ...lesson, id: `other.${index + 1}`, exercises: coreExercises(lesson) })),
};
