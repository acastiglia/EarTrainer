import { describe, expect, it } from "vitest";
import {
  ScaleDegree as D,
  SessionHistory,
  attemptCredit,
  builtInNoteSet,
  correctCount,
  exerciseIdentity,
  noteAnswers,
  parseSessionRecord,
  sessionAccuracy,
  upgradedSessionRecord,
} from "../src/core";
import type { Attempt, ScaleDegree, SessionRecord, SessionRecordVersion1 } from "../src/core";

const doMiSolSet = builtInNoteSet("doMiSol")!;
const doMiSol = exerciseIdentity(doMiSolSet, "cadence", "every", "oneOctave");
const doMiSolDrone = exerciseIdentity(doMiSolSet, "drone", "every", "oneOctave");

function degreeSessionVersion1(id: string, degree: ScaleDegree, results: boolean[], exercise = doMiSol): SessionRecordVersion1 {
  const { title, notes } = doMiSolSet;
  return {
    id,
    startedAt: "2026-12-19T10:00:00.000Z",
    endedAt: "2026-12-19T10:05:00.000Z",
    exercise,
    settings: {
      noteSet: { id: "doMiSol", title, notes: [...notes] },
      context: "cadence",
      cadenceFrequency: "every",
      keyboardRange: "oneOctave",
      questionCount: 20,
      playKeyArpeggio: false,
    },
    answers: results.map((correct) => ({ key: 2, degree, octave: 0, answered: correct ? degree : D.two, replays: 1, seconds: 1.2 })),
    endedEarly: false,
  };
}

function degreeSession(id: string, degree: ScaleDegree, results: boolean[], exercise = doMiSol): SessionRecord {
  return upgradedSessionRecord(degreeSessionVersion1(id, degree, results, exercise));
}

function sessionVersion1(id: string, correct: number, count: number, exercise = doMiSol): SessionRecordVersion1 {
  const results = [...Array<boolean>(correct).fill(true), ...Array<boolean>(count - correct).fill(false)];
  return degreeSessionVersion1(id, D.one, results, exercise);
}

function session(id: string, correct: number, count: number, exercise = doMiSol): SessionRecord {
  return upgradedSessionRecord(sessionVersion1(id, correct, count, exercise));
}

const window = (correct: number): boolean[] => [
  ...Array<boolean>(SessionHistory.degreeWindow - correct).fill(false),
  ...Array<boolean>(correct).fill(true),
];

describe("session records", () => {
  it("round-trips through JSON", () => {
    const record = session("a", 3, 4);
    expect(parseSessionRecord(JSON.parse(JSON.stringify(record)))).toEqual(record);
  });

  it("accepts a level and a practice key", () => {
    const record = session("a", 3, 4);
    const withLevel = { ...record, settings: { ...record.settings, level: "majorKeys.4", practiceKey: 7 } };
    expect(parseSessionRecord(withLevel)).toEqual(withLevel);
  });

  it("accepts a lesson and its course, and rejects them when they aren't text", () => {
    const record = session("a", 3, 4);
    const withLesson = { ...record, settings: { ...record.settings, lesson: "scaleDegrees.2", course: "scaleDegrees" } };
    expect(parseSessionRecord(JSON.parse(JSON.stringify(withLesson)))).toEqual(withLesson);
    expect(parseSessionRecord({ ...record, settings: { ...record.settings, lesson: 2 } })).toBeUndefined();
    expect(parseSessionRecord({ ...record, settings: { ...record.settings, course: null } })).toBeUndefined();
  });

  it("reads a lesson and its course saved before the rename as a course and its curriculum", () => {
    const record = session("a", 3, 4);
    const saved = { ...record, settings: { ...record.settings, course: "scaleDegrees.2", curriculum: "scaleDegrees" } };
    const read = { ...record, settings: { ...record.settings, lesson: "scaleDegrees.2", course: "scaleDegrees" } };
    expect(parseSessionRecord(JSON.parse(JSON.stringify(saved)))).toEqual(read);
  });

  it("accepts dictation attempts with one answer per note", () => {
    const record = session("a", 3, 4);
    const attempt = {
      ...record.attempts[0],
      type: "dictation",
      expected: [{ degree: D.one, octave: 0 }, { degree: D.three, octave: 0 }, { degree: D.five, octave: 0 }],
      answered: [D.one, D.three, D.two],
    };
    const dictated = { ...record, attempts: [attempt] };
    expect(parseSessionRecord(JSON.parse(JSON.stringify(dictated)))).toEqual(dictated);
    expect(parseSessionRecord({ ...record, attempts: [{ ...attempt, answered: [D.one, D.three] }] })).toBeUndefined();
    expect(parseSessionRecord({ ...record, attempts: [{ ...attempt, type: "melody" }] })).toBeUndefined();
  });

  it("reads a version 1 record as one-note attempts of its exercise", () => {
    const record = parseSessionRecord(JSON.parse(JSON.stringify(sessionVersion1("a", 1, 2))))!;
    expect(record.version).toBe(2);
    expect(record.attempts).toEqual([
      { exercise: doMiSol, type: "dictation", difficulty: 1, key: 2, given: [], expected: [{ degree: D.one, octave: 0 }], answered: [D.one], replays: 1, seconds: 1.2 },
      { exercise: doMiSol, type: "dictation", difficulty: 1, key: 2, given: [], expected: [{ degree: D.one, octave: 0 }], answered: [D.two], replays: 1, seconds: 1.2 },
    ]);
    expect(noteAnswers(record)).toEqual(sessionVersion1("a", 1, 2).answers);
  });

  it("gives version 1 drone sessions and larger note sets one note's difficulty", () => {
    const drone = sessionVersion1("a", 1, 1);
    drone.settings.context = "drone";
    expect(parseSessionRecord(drone)!.attempts[0].difficulty).toBe(2);
    const chromatic = sessionVersion1("b", 1, 1);
    chromatic.settings.noteSet = { id: "chromatic", title: "Chromatic", notes: [...builtInNoteSet("chromatic")!.notes] };
    expect(parseSessionRecord(chromatic)!.attempts[0].difficulty).toBe(3);
  });

  it("counts notes, not degrees, for a version 1 session's difficulty", () => {
    const sixNotes = sessionVersion1("c", 1, 1);
    const pentatonicAndUpperDo = [D.one, D.two, D.three, D.five, D.six].map((degree) => ({ degree, octave: 0 }));
    sixNotes.settings.noteSet = { id: "custom-a", title: "Pentatonic", notes: [...pentatonicAndUpperDo, { degree: D.one, octave: 1 }] };
    expect(parseSessionRecord(sixNotes)!.attempts[0].difficulty).toBe(2);
  });

  it.each([
    ["a missing id", (record: SessionRecordVersion1) => ({ ...record, id: undefined })],
    ["an invalid key", (record: SessionRecordVersion1) => ({ ...record, answers: [{ ...record.answers[0], key: 12 }] })],
    ["an invalid answered degree", (record: SessionRecordVersion1) => ({ ...record, answers: [{ ...record.answers[0], answered: 12 }] })],
    ["negative replays", (record: SessionRecordVersion1) => ({ ...record, answers: [{ ...record.answers[0], replays: -1 }] })],
    ["negative seconds", (record: SessionRecordVersion1) => ({ ...record, answers: [{ ...record.answers[0], seconds: -1 }] })],
    ["an unknown context", (record: SessionRecordVersion1) => ({ ...record, settings: { ...record.settings, context: "choir" } })],
    ["a null question count", (record: SessionRecordVersion1) => ({ ...record, settings: { ...record.settings, questionCount: null } })],
    ["a note set without notes", (record: SessionRecordVersion1) => ({ ...record, settings: { ...record.settings, noteSet: { id: "x", title: "X" } } })],
    ["answers that aren't a list", (record: SessionRecordVersion1) => ({ ...record, answers: {} })],
  ])("rejects a version 1 record with %s", (_, corrupt) => {
    expect(parseSessionRecord(corrupt(sessionVersion1("a", 3, 4)))).toBeUndefined();
  });

  const withAttempt = (record: SessionRecord, changes: Record<string, unknown>) => ({
    ...record,
    attempts: [{ ...record.attempts[0], ...changes }],
  });

  it.each([
    ["a missing id", (record: SessionRecord) => ({ ...record, id: undefined })],
    ["an unknown version", (record: SessionRecord) => ({ ...record, version: 3 })],
    ["answers instead of attempts", (record: SessionRecord) => ({ ...record, attempts: undefined, answers: sessionVersion1("a", 3, 4).answers })],
    ["attempts that aren't a list", (record: SessionRecord) => ({ ...record, attempts: {} })],
    ["an unknown context", (record: SessionRecord) => ({ ...record, settings: { ...record.settings, context: "choir" } })],
    ["a missing exercise", (record: SessionRecord) => withAttempt(record, { exercise: undefined })],
    ["an unknown type", (record: SessionRecord) => withAttempt(record, { type: "sing" })],
    ["a zero difficulty", (record: SessionRecord) => withAttempt(record, { difficulty: 0 })],
    ["a fractional difficulty", (record: SessionRecord) => withAttempt(record, { difficulty: 1.5 })],
    ["an invalid key", (record: SessionRecord) => withAttempt(record, { key: 12 })],
    ["an invalid given note", (record: SessionRecord) => withAttempt(record, { given: [{ degree: 12, octave: 0 }] })],
    ["no expected notes", (record: SessionRecord) => withAttempt(record, { expected: [], answered: [] })],
    ["an invalid expected note", (record: SessionRecord) => withAttempt(record, { expected: [{ degree: 0, octave: 0.5 }] })],
    ["an invalid answered degree", (record: SessionRecord) => withAttempt(record, { answered: [12] })],
    ["fewer answers than expected notes", (record: SessionRecord) => withAttempt(record, { expected: [{ degree: 0, octave: 0 }, { degree: 4, octave: 0 }] })],
    ["negative replays", (record: SessionRecord) => withAttempt(record, { replays: -1 })],
    ["negative seconds", (record: SessionRecord) => withAttempt(record, { seconds: -1 })],
  ])("rejects a version 2 record with %s", (_, corrupt) => {
    expect(parseSessionRecord(corrupt(session("a", 3, 4)))).toBeUndefined();
  });

  it("rejects values that aren't records", () => {
    expect(parseSessionRecord(null)).toBeUndefined();
    expect(parseSessionRecord([])).toBeUndefined();
    expect(parseSessionRecord("session")).toBeUndefined();
  });

  it("has no accuracy without answers", () => {
    expect(sessionAccuracy(session("a", 0, 0))).toBeUndefined();
    expect(sessionAccuracy(session("a", 3, 4))).toBe(0.75);
  });

  it("counts each note of an attempt as an answer, and credits each attempt its share of right notes", () => {
    const attempt: Attempt = {
      exercise: "dictation",
      type: "dictation",
      difficulty: 2,
      key: 5,
      given: [],
      expected: [{ degree: D.one, octave: 0 }, { degree: D.five, octave: 0 }],
      answered: [D.one, D.four],
      replays: 2,
      seconds: 3,
    };
    const record: SessionRecord = { ...session("a", 0, 0), attempts: [attempt, { ...attempt, answered: [D.one, D.five] }] };
    expect(noteAnswers(record)).toEqual([
      { key: 5, degree: D.one, octave: 0, answered: D.one, replays: 2, seconds: 3 },
      { key: 5, degree: D.five, octave: 0, answered: D.four, replays: 2, seconds: 3 },
      { key: 5, degree: D.one, octave: 0, answered: D.one, replays: 2, seconds: 3 },
      { key: 5, degree: D.five, octave: 0, answered: D.five, replays: 2, seconds: 3 },
    ]);
    expect(record.attempts.map(attemptCredit)).toEqual([0.5, 1]);
    expect(correctCount(record)).toBe(3);
    expect(sessionAccuracy(record)).toBe(0.75);
  });
});

describe("SessionHistory", () => {
  it("keeps the most recent records when adding", () => {
    const history = new SessionHistory();
    for (let index = 0; index <= SessionHistory.limit; index++) history.add(session(String(index), 1, 1));
    expect(history.records).toHaveLength(SessionHistory.limit);
    expect(history.records[0].id).toBe("1");
    expect(history.records.at(-1)!.id).toBe(String(SessionHistory.limit));
  });

  it("keeps the most recent records it is given", () => {
    const records = Array.from({ length: SessionHistory.limit + 1 }, (_, index) => session(String(index), 1, 1));
    expect(new SessionHistory(records).records[0].id).toBe("1");
  });

  it("lists an exercise's sessions in order", () => {
    const history = new SessionHistory([session("a", 1, 5), session("b", 1, 5, doMiSolDrone), session("c", 1, 5)]);
    expect(history.sessionsFor(doMiSol).map(({ id }) => id)).toEqual(["a", "c"]);
    expect(history.sessionsFor("other")).toEqual([]);
  });

  /** A session with one melody per entry, the entry being how many of its three notes were answered right. */
  function melodySession(id: string, rightNotes: number[]): SessionRecord {
    const attempts = rightNotes.map((right): Attempt => ({
      exercise: doMiSol,
      type: "dictation",
      difficulty: 3,
      key: 0,
      given: [],
      expected: Array.from({ length: 3 }, () => ({ degree: D.one, octave: 0 })),
      answered: Array.from({ length: 3 }, (_, index) => (index < right ? D.one : D.two)),
      replays: 0,
      seconds: 1,
    }));
    return { ...session(id, 0, 0), attempts };
  }

  it("weighs a melody's accuracy as much as a single note's", () => {
    const melody = melodySession("a", [0]).attempts[0];
    const record = { ...session("b", 1, 1), attempts: [...session("b", 1, 1).attempts, melody] };
    expect(sessionAccuracy(record)).toBe(0.5);
  });

  it("credits a melody with no note right nothing and a fully right one in full", () => {
    expect(melodySession("a", [0, 3]).attempts.map(attemptCredit)).toEqual([0, 1]);
  });

  describe("comparison", () => {
    it("doesn't count the same shares summed in another order as a personal best", () => {
      const first = melodySession("a", [1, 2, 3, 0, 0]);
      const second = melodySession("b", [3, 2, 1, 0, 0]);
      expect(sessionAccuracy(second)).not.toBe(sessionAccuracy(first));
      expect(new SessionHistory([first, second]).comparison(second)?.isPersonalBest).toBe(false);
    });

    it("counts a single extra right note as a personal best", () => {
      const better = melodySession("b", [3, 2, 2, 0, 0]);
      expect(new SessionHistory([melodySession("a", [3, 2, 1, 0, 0]), better]).comparison(better)?.isPersonalBest).toBe(true);
    });

    it("says a first session has nothing to compare", () => {
      const first = session("a", 4, 5);
      expect(new SessionHistory([first]).comparison(first)).toEqual({ accuracy: 0.8, previousSessionCount: 0, isPersonalBest: false });
    });

    it("doesn't compare short sessions", () => {
      const short = session("b", 4, 4);
      expect(new SessionHistory([session("a", 1, 5), short]).comparison(short)).toBeUndefined();
    });

    it("ignores earlier short sessions", () => {
      const latest = session("c", 5, 5);
      const history = new SessionHistory([session("a", 1, 4), session("b", 0, 4), latest]);
      expect(history.comparison(latest)?.previousSessionCount).toBe(0);
    });

    it("compares with the mean of the last five sessions of the exercise", () => {
      const earlier = [0, 1, 2, 3, 4, 5].map((index) => session(`e${index}`, index % 2 === 0 ? 5 : 3, 10));
      const latest = session("latest", 9, 10);
      const history = new SessionHistory([...earlier, session("drone", 0, 10, doMiSolDrone), latest]);
      const comparison = history.comparison(latest)!;
      expect(comparison.previousSessionCount).toBe(5);
      expect(comparison.previousAccuracy).toBeCloseTo((0.3 + 0.5 + 0.3 + 0.5 + 0.3) / 5, 12);
      expect(comparison.accuracy).toBe(0.9);
    });

    it("compares only with sessions before it", () => {
      const middle = session("b", 5, 10);
      const history = new SessionHistory([session("a", 2, 10), middle, session("c", 10, 10)]);
      expect(history.comparison(middle)).toMatchObject({ previousAccuracy: 0.2, previousSessionCount: 1 });
    });

    it("compares a session outside the history with all of it", () => {
      const history = new SessionHistory([session("a", 2, 10), session("b", 4, 10)]);
      expect(history.comparison(session("new", 5, 10))?.previousSessionCount).toBe(2);
    });

    it("finds a personal best against earlier sessions with as many answers", () => {
      const best = session("best", 9, 10);
      const history = new SessionHistory([session("a", 8, 10), session("short", 5, 5), best]);
      expect(history.comparison(best)?.isPersonalBest).toBe(true);
    });

    it("doesn't count a tie as a personal best", () => {
      const tie = session("tie", 8, 10);
      expect(new SessionHistory([session("a", 16, 20), tie]).comparison(tie)?.isPersonalBest).toBe(false);
    });

    it("needs an earlier session as long for a personal best", () => {
      const long = session("long", 20, 20);
      expect(new SessionHistory([session("a", 5, 10), long]).comparison(long)?.isPersonalBest).toBe(false);
    });
  });

  describe("moved degrees", () => {
    it("need two full windows", () => {
      const history = new SessionHistory([degreeSession("a", D.three, [...window(0), ...window(19).slice(1)])]);
      expect(history.movedDegrees(doMiSol)).toEqual([]);
    });

    it("compare the last twenty answers with the twenty before", () => {
      const old = Array<boolean>(10).fill(true);
      const previous = [...Array<boolean>(9).fill(false), ...Array<boolean>(11).fill(true)];
      const recent = [...Array<boolean>(5).fill(false), ...Array<boolean>(15).fill(true)];
      const history = new SessionHistory([degreeSession("a", D.three, [...old, ...previous]), degreeSession("b", D.three, recent)]);
      expect(history.movedDegrees(doMiSol)).toEqual([{ degree: D.three, previousAccuracy: 0.55, recentAccuracy: 0.75 }]);
    });

    it("leave out changes under twenty points", () => {
      const history = new SessionHistory([degreeSession("a", D.three, [...window(10), ...window(13)])]);
      expect(history.movedDegrees(doMiSol)).toEqual([]);
    });

    it("list improvements first, then larger changes, then lower degrees, at most three", () => {
      const history = new SessionHistory([
        degreeSession("one", D.one, [...window(20), ...window(4)]),
        degreeSession("three", D.three, [...window(10), ...window(14)]),
        degreeSession("five", D.five, [...window(10), ...window(18)]),
        degreeSession("seven", D.seven, [...window(2), ...window(6)]),
      ]);
      expect(history.movedDegrees(doMiSol).map(({ degree }) => degree)).toEqual([D.five, D.three, D.seven]);
    });

    it("count only the exercise's answers", () => {
      const history = new SessionHistory([
        degreeSession("a", D.three, window(0)),
        degreeSession("b", D.three, window(20), doMiSolDrone),
      ]);
      expect(history.movedDegrees(doMiSol)).toEqual([]);
    });
  });

  describe("trend", () => {
    it("has a rolling mean over five comparable sessions", () => {
      const records = [2, 4, 6, 8, 10, 10].map((correct) => session(`s${correct}`, correct, 10));
      const trend = new SessionHistory([session("short", 0, 4), ...records]).trend(doMiSol);
      expect(trend.map(({ sessionID }) => sessionID)).toEqual(records.map(({ id }) => id));
      expect(trend.map(({ accuracy }) => accuracy)).toEqual([0.2, 0.4, 0.6, 0.8, 1, 1]);
      expect(trend[0].rollingMean).toBeCloseTo(0.2, 12);
      expect(trend[1].rollingMean).toBeCloseTo(0.3, 12);
      expect(trend[5].rollingMean).toBeCloseTo(0.76, 12);
    });

    it("is empty without sessions", () => {
      expect(new SessionHistory().trend(doMiSol)).toEqual([]);
    });
  });
});
