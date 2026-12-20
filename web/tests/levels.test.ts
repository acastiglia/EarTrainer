import { describe, expect, it } from "vitest";
import {
  ScaleDegree as D,
  SessionHistory,
  builtInNoteSet,
  emptyPathProgress,
  exerciseIdentity,
  fixedUtcOffset,
  isLevelPassed,
  levelExercise,
  levelInPath,
  majorKeysPath,
  makeLevel,
  newlyPassedLevels,
  parsePathProgress,
  passLevels,
  standardUnlockRule,
  suggestedLevel,
  unlockProgress,
  unlockWindow,
  upgradedSessionRecord,
} from "../src/core";
import type { AnswerRecord, KeyContext, Level, ScaleDegree, SessionRecord, UnlockProgress } from "../src/core";

const levels = majorKeysPath.levels;
const doSol = levels[0];
const utc = fixedUtcOffset(0);

const mistaken = (degree: ScaleDegree): ScaleDegree => ((degree + 1) % 12) as ScaleDegree;

function degreeAnswers(degree: ScaleDegree, correct: number, wrong = 0): AnswerRecord[] {
  return Array.from({ length: wrong + correct }, (_, index) => ({
    key: index % 12,
    degree,
    octave: 0,
    answered: index < wrong ? mistaken(degree) : degree,
    replays: 0,
    seconds: 0,
  }));
}

function levelAnswers(level: Level, count: number, wrong = 0): AnswerRecord[] {
  const { notes } = level.noteSet;
  return Array.from({ length: count }, (_, index) => {
    const { degree, octave } = notes[index % notes.length];
    return { key: index % 12, degree, octave, answered: index < wrong ? mistaken(degree) : degree, replays: 0, seconds: 0 };
  });
}

const time = (day: number, hour = 9): string =>
  `2026-12-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:00:00.000Z`;

function session(id: string, level: Level, startedAt: string, answers: AnswerRecord[], context: KeyContext = level.context): SessionRecord {
  const { title, notes } = level.noteSet;
  return upgradedSessionRecord({
    id,
    startedAt,
    endedAt: startedAt,
    exercise: exerciseIdentity(level.noteSet, context, level.cadenceFrequency, level.targetRange),
    settings: {
      noteSet: { id: level.id, title, notes: [...notes] },
      context,
      cadenceFrequency: level.cadenceFrequency,
      keyboardRange: "oneOctave",
      questionCount: answers.length,
      playKeyArpeggio: false,
      level: level.id,
    },
    answers,
    endedEarly: false,
  });
}

const good = (id: string, day: number, count = 20): SessionRecord => session(id, doSol, time(day), levelAnswers(doSol, count));
const scored = (id: string, day: number, count: number, wrong: number): SessionRecord =>
  session(id, doSol, time(day), levelAnswers(doSol, count, wrong));

const progress = (records: SessionRecord[], level: Level = doSol, offset = utc): UnlockProgress =>
  unlockProgress(level, new SessionHistory(records), offset);

describe("the Major keys path", () => {
  it("has thirteen numbered levels and doesn't lock them", () => {
    expect(majorKeysPath.locksLevels).toBe(false);
    expect(levels.map(({ id }) => id)).toEqual(Array.from({ length: 13 }, (_, index) => `majorKeys.${index + 1}`));
    expect(levels[5].title).toBe("Level 6 · Fa");
  });

  it("adds each of the first eleven levels' new notes to the level before", () => {
    let previous: string[] = [];
    for (const level of levels.slice(0, 11)) {
      const key = ({ degree, octave }: { degree: number; octave: number }) => `${degree}.${octave}`;
      expect(level.newNotes.length).toBeGreaterThan(0);
      expect(new Set(level.noteSet.notes.map(key))).toEqual(new Set([...previous, ...level.newNotes.map(key)]));
      previous = level.noteSet.notes.map(key);
    }
  });

  it("keeps upper do in play from level 3 to level 11", () => {
    const hasUpperDo = levels.map(({ noteSet }) => noteSet.notes.some(({ degree, octave }) => degree === D.one && octave === 1));
    expect(hasUpperDo).toEqual([false, false, ...Array<boolean>(9).fill(true), false, false]);
  });

  it("ends with all twelve after a cadence, then with a drone", () => {
    const chromatic = builtInNoteSet("chromatic")!;
    expect(levels[11].noteSet.notes).toEqual(chromatic.notes);
    expect(levels[12].noteSet.notes).toEqual(chromatic.notes);
    expect(levels.map(({ context }) => context)).toEqual([...Array<string>(12).fill("cadence"), "drone"]);
  });

  it("makes every level a different exercise, the same as free practice of its notes", () => {
    expect(new Set(levels.map(levelExercise)).size).toBe(levels.length);
    expect(levelExercise(levels[2])).toBe(exerciseIdentity(builtInNoteSet("doMiSolDo")!, "cadence", "every", "oneOctave"));
  });

  it("finds a level by id", () => {
    expect(levelInPath(majorKeysPath, "majorKeys.4")?.title).toBe("Level 4 · Re");
    expect(levelInPath(majorKeysPath, "majorKeys.14")).toBeUndefined();
  });
});

describe("makeLevel", () => {
  it("needs a valid note set containing the new notes", () => {
    expect(makeLevel("a", "A", [{ degree: D.one, octave: 0 }], [])).toBeUndefined();
    const notes = [
      { degree: D.five, octave: 0 },
      { degree: D.one, octave: 0 },
    ];
    expect(makeLevel("a", "A", notes, [{ degree: D.two, octave: 0 }])).toBeUndefined();
    const level = makeLevel("a", "A", notes, notes)!;
    expect(level.newNotes).toEqual([...notes].reverse());
    expect(level.unlock).toEqual(standardUnlockRule);
  });
});

describe("unlock progress", () => {
  it("meets nothing without sessions", () => {
    const result = progress([]);
    expect(result.sessions).toEqual([]);
    expect(result.overallAccuracy).toBeUndefined();
    expect(result.weakestDegree).toEqual({ degree: D.one, correct: 0, answers: 0, isMet: false });
    expect(result.isMet).toBe(false);
  });

  it("passes three good sessions on two days", () => {
    const result = progress([good("a", 1), good("b", 1), good("c", 2)]);
    expect(result.days).toBe(2);
    expect(result.isMet).toBe(true);
  });

  it("needs three sessions", () => {
    const result = progress([good("a", 1), good("b", 2)]);
    expect(result.hasEnoughSessions).toBe(false);
    expect(result.isMet).toBe(false);
  });

  it("skips sessions under ten answers", () => {
    const records = [good("a", 1), good("b", 1), good("c", 2), scored("short", 3, 9, 9), good("d", 3)];
    expect(unlockWindow(new SessionHistory(records), levelExercise(doSol), standardUnlockRule).map(({ id }) => id)).toEqual([
      "b",
      "c",
      "d",
    ]);
    expect(progress(records).isMet).toBe(true);
  });

  it("reaches back until the window holds thirty answers", () => {
    const rule = { ...standardUnlockRule, sessions: 2 };
    const records = [good("a", 1, 10), good("b", 1, 10), good("c", 1, 10), good("d", 1, 10), good("e", 1, 12)];
    expect(unlockWindow(new SessionHistory(records), levelExercise(doSol), rule).map(({ id }) => id)).toEqual(["c", "d", "e"]);
  });

  it("counts thresholds as met when reached exactly", () => {
    const result = progress([scored("a", 1, 10, 2), scored("b", 1, 20, 1), scored("c", 2, 20, 2)]);
    expect(result.overallAccuracy).toBe(0.9);
    expect(result.sessions.map(({ accuracy }) => accuracy)).toEqual([0.8, 0.95, 0.9]);
    expect(result.isOverallMet && result.isEverySessionMet).toBe(true);
  });

  it("fails one weak session even with a high overall", () => {
    const result = progress([good("a", 1), good("b", 1), scored("c", 2, 10, 3)]);
    expect(result.isOverallMet).toBe(true);
    expect(result.isEverySessionMet).toBe(false);
  });

  it("stops counting a weak session once it leaves the window", () => {
    const records = [scored("weak", 1, 20, 10), good("a", 1), good("b", 2)];
    expect(progress(records).isMet).toBe(false);
    expect(progress([...records, good("c", 2)]).isMet).toBe(true);
  });

  it("counts calendar days at the learner's offset", () => {
    const records = ["2026-12-01T23:30:00.000Z", "2026-12-02T00:30:00Z"].map((startedAt, index) =>
      session(`s${index}`, doSol, startedAt, levelAnswers(doSol, 20)),
    );
    expect(progress(records).days).toBe(2);
    expect(progress(records, doSol, fixedUtcOffset(120)).days).toBe(1);
    expect(progress(records, doSol, fixedUtcOffset(-120)).days).toBe(1);
  });

  it("adds no day for an unreadable time", () => {
    expect(progress([good("a", 1), session("x", doSol, "yesterday", levelAnswers(doSol, 20))]).days).toBe(1);
  });

  it("judges a degree with few answers in the window on its last five", () => {
    const earlier = session("earlier", doSol, time(1), [...degreeAnswers(D.five, 1, 1), ...degreeAnswers(D.one, 10)]);
    const recent = ["a", "b", "c"].map((id) =>
      session(id, doSol, time(2), [...degreeAnswers(D.one, 10), ...(id === "c" ? degreeAnswers(D.five, 3) : [])]),
    );
    expect(progress([earlier, ...recent]).degrees[1]).toEqual({ degree: D.five, correct: 4, answers: 5, accuracy: 0.8, isMet: true });
  });

  it("doesn't meet a degree with fewer than five answers in all, and calls it the weakest", () => {
    const records = ["a", "b", "c"].map((id) =>
      session(id, doSol, time(id === "c" ? 2 : 1), [...degreeAnswers(D.one, 10), ...(id === "c" ? degreeAnswers(D.five, 4) : [])]),
    );
    const result = progress(records);
    expect(result.weakestDegree).toEqual({ degree: D.five, correct: 4, answers: 4, accuracy: 1, isMet: false });
    expect(result.isMet).toBe(false);
  });

  it("calls the lowest degree the weakest when all are met", () => {
    const answers = [...degreeAnswers(D.one, 9, 1), ...degreeAnswers(D.five, 10)];
    const result = progress(["a", "b", "c"].map((id) => session(id, doSol, time(1), answers)));
    expect(result.weakestDegree.degree).toBe(D.one);
    expect(result.weakestDegree.accuracy).toBe(0.9);
  });

  it("ignores sessions of other exercises", () => {
    const allTwelve = levels[11];
    const records = [1, 2, 3].map((day) => session(`s${day}`, allTwelve, time(day), levelAnswers(allTwelve, 24)));
    expect(progress(records, allTwelve).isMet).toBe(true);
    expect(progress(records, levels[12]).sessions).toEqual([]);
  });
});

describe("path progress", () => {
  const passing = (level: Level, wrong = 0): SessionRecord[] =>
    [1, 2, 3].map((day) => session(`${level.id}-${day}`, level, time(day), levelAnswers(level, 24, wrong)));

  it("suggests the first level not yet passed", () => {
    expect(suggestedLevel(emptyPathProgress, majorKeysPath)?.id).toBe("majorKeys.1");
    expect(suggestedLevel({ passedLevelIDs: ["majorKeys.1", "majorKeys.3"] }, majorKeysPath)?.id).toBe("majorKeys.2");
    expect(suggestedLevel({ passedLevelIDs: levels.map(({ id }) => id) }, majorKeysPath)).toBeUndefined();
  });

  it("passes a level whose rule is met, in any order, with the earlier levels it includes", () => {
    const records = passing(levels[9]);
    const history = new SessionHistory(records);
    expect(newlyPassedLevels(emptyPathProgress, records[2], majorKeysPath, history, utc)).toEqual(levels.slice(0, 10));
    expect(newlyPassedLevels(emptyPathProgress, records[1], majorKeysPath, new SessionHistory(records.slice(0, 2)), utc)).toEqual([]);
  });

  it("doesn't pass earlier levels again", () => {
    const records = passing(levels[5]);
    const progress = { passedLevelIDs: ["majorKeys.1", "majorKeys.2"] };
    const passed = newlyPassedLevels(progress, records[2], majorKeysPath, new SessionHistory(records), utc);
    expect(passed.map(({ id }) => id)).toEqual(["majorKeys.3", "majorKeys.4", "majorKeys.5", "majorKeys.6"]);
  });

  it("passes only the earlier levels whose notes the passed level includes", () => {
    const note = (degree: ScaleDegree) => ({ degree, octave: 0 });
    const solLaTi = makeLevel("a", "Sol, La, Ti", [note(7), note(9), note(11)], [])!;
    const doRe = makeLevel("b", "Do, Re", [note(0), note(2)], [])!;
    const doReMi = makeLevel("c", "Do, Re, Mi", [note(0), note(2), note(4)], [note(4)])!;
    const later = makeLevel("d", "Do, Mi", [note(0), note(4)], [])!;
    const custom = { id: "custom", title: "Custom", levels: [solLaTi, doRe, doReMi, later], locksLevels: false };
    const records = passing(doReMi);
    const passed = newlyPassedLevels(emptyPathProgress, records[2], custom, new SessionHistory(records), utc);
    expect(passed.map(({ id }) => id)).toEqual(["b", "c"]);
  });

  it("doesn't pass a level again", () => {
    const records = passing(doSol);
    const progress = { passedLevelIDs: [doSol.id] };
    expect(newlyPassedLevels(progress, records[2], majorKeysPath, new SessionHistory(records), utc)).toEqual([]);
  });

  it("checks only levels of the session's exercise", () => {
    const other = session("other", levels[1], time(4), levelAnswers(levels[1], 3));
    const history = new SessionHistory([...passing(doSol), other]);
    expect(newlyPassedLevels(emptyPathProgress, other, majorKeysPath, history, utc)).toEqual([]);
  });

  it("keeps passed levels passed, once each", () => {
    let progress = passLevels(emptyPathProgress, [doSol]);
    progress = passLevels(progress, [doSol, levels[1]]);
    expect(progress.passedLevelIDs).toEqual(["majorKeys.1", "majorKeys.2"]);
    const weak = passing(doSol, 24);
    expect(newlyPassedLevels(progress, weak[2], majorKeysPath, new SessionHistory(weak), utc)).toEqual([]);
    expect(isLevelPassed(progress, doSol)).toBe(true);
  });

  it("parses stored progress", () => {
    const progress = { passedLevelIDs: ["majorKeys.2", "majorKeys.1"] };
    expect(parsePathProgress(JSON.parse(JSON.stringify(progress)))).toEqual(progress);
    expect(parsePathProgress(null)).toBeUndefined();
    expect(parsePathProgress({ passedLevelIDs: [1] })).toBeUndefined();
    expect(parsePathProgress({})).toBeUndefined();
  });
});
