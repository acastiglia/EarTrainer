import { describe, expect, it } from "vitest";
import {
  NoteEvent,
  PianoRenderer,
  PianoSamples,
  RecordedNote,
  ScaleDegree,
  SeededRandomNumberGenerator,
  SessionHistory,
  ToneRenderer,
  allKeys,
  allScaleDegrees,
  arpeggioEvents,
  builtInNoteSet,
  builtInNoteSets,
  decodeCustomNoteSets,
  defaultNoteSetTitle,
  exerciseIdentity,
  expectedPitches,
  contextEvents,
  dictation,
  fixedUtcOffset,
  frequency,
  keyName,
  keyboardPitches,
  keyboardRanges,
  levelExercise,
  levelInPath,
  majorKeysPath,
  makeNoteSet,
  newlyPassedLevels,
  noteName,
  noteSetPreviewEventsInKey,
  noteAnswers,
  parseSessionRecord,
  passLevels,
  practiceKeyboardRange,
  resolutionPitches,
  resolveNoteSet,
  suggestedLevel,
  unlockProgress,
  unlockWindow,
  unlockWindowLimits,
} from "../src/core";
import type {
  CadenceFrequency,
  Item,
  KeyContext,
  KeyboardRange,
  MovedDegree,
  NoteSet,
  PathProgress,
  PresetNote,
  SessionComparison,
  SessionRecord,
  SessionRecordVersion1,
  TrendPoint,
  UnlockProgress,
  UnlockRule,
} from "../src/core";
import { fixtureExists, loadFixture } from "./fixtures";

const tolerance = 1e-9;

/** The record as the Swift core writes it, with one answer per note. */
function asVersion1(record: SessionRecord): SessionRecordVersion1 {
  const { version, attempts, ...fields } = record;
  return { ...fields, answers: noteAnswers(record) };
}

const identifyItem = (key: number, degree: ScaleDegree, octave = 0): Item => ({ id: "item", key, given: [], expected: [{ degree, octave }] });

interface EventFixture {
  pitches: number[];
  start: number;
  duration: number;
  level: number;
  isSustained: boolean;
}

function expectEvents(actual: NoteEvent[], expected: EventFixture[]): void {
  expect(actual).toHaveLength(expected.length);
  actual.forEach((event, index) => {
    const fixture = expected[index];
    expect(event.pitches).toEqual(fixture.pitches);
    expect(Math.abs(event.start - fixture.start)).toBeLessThan(tolerance);
    expect(Math.abs(event.duration - fixture.duration)).toBeLessThan(tolerance);
    expect(Math.abs(event.level - fixture.level)).toBeLessThan(tolerance);
    expect(event.isSustained).toBe(fixture.isSustained);
  });
}

describe.skipIf(!fixtureExists("keys.json"))("keys fixture", () => {
  it("matches key names and note spelling", () => {
    const fixture = loadFixture<{ tonic: number; name: string; noteNames: string[] }[]>("keys.json");
    expect(fixture.map((entry) => entry.tonic)).toEqual([...allKeys]);
    for (const entry of fixture) {
      expect(keyName(entry.tonic)).toBe(entry.name);
      expect(allScaleDegrees.map((degree) => noteName(entry.tonic, degree))).toEqual(entry.noteNames);
    }
  });
});

describe.skipIf(!fixtureExists("questions.json"))("questions fixture", () => {
  it("matches targets and resolutions", () => {
    const fixture = loadFixture<
      { tonic: number; degree: ScaleDegree; octave: number; target: number; resolution: number[] }[]
    >("questions.json");
    expect(fixture).toHaveLength(156);
    for (const entry of fixture) {
      const [target] = expectedPitches(identifyItem(entry.tonic, entry.degree, entry.octave));
      expect(target).toBe(entry.target);
      expect(resolutionPitches(target, entry.tonic)).toEqual(entry.resolution);
    }
  });
});

describe.skipIf(!fixtureExists("arpeggios.json"))("arpeggios fixture", () => {
  it("matches the I arpeggio in every key", () => {
    const fixture = loadFixture<{ tonic: number; noteDuration: number; events: EventFixture[] }[]>("arpeggios.json");
    expect(fixture).toHaveLength(12);
    for (const entry of fixture) expectEvents(arpeggioEvents(entry.tonic, entry.noteDuration), entry.events);
  });
});

describe.skipIf(!fixtureExists("events.json"))("events fixture", () => {
  it("matches the event lists for each context", () => {
    type Lists = Record<"context" | "target" | "prompt" | "promptWithArpeggio" | "resolution", EventFixture[]>;
    const fixture = loadFixture<
      ({ tonic: number; degree: ScaleDegree; noteDuration: number; cadence: Lists; drone: Lists })[]
    >("events.json");
    expect(fixture).toHaveLength(12);
    for (const entry of fixture) {
      const item = identifyItem(entry.tonic, entry.degree);
      const noteDuration = entry.noteDuration;
      for (const context of ["cadence", "drone"] as const) {
        const params = { tones: builtInNoteSet("chromatic")!, context, length: 1, cadenceFrequency: "every", range: "oneOctave" } as const;
        expectEvents(contextEvents(entry.tonic, context, noteDuration), entry[context].context);
        expectEvents(dictation.replayEvents(item, params, noteDuration), entry[context].target);
        expectEvents(dictation.promptEvents(item, params, { noteDuration, withArpeggio: false }), entry[context].prompt);
        expectEvents(dictation.promptEvents(item, params, { noteDuration, withArpeggio: true }), entry[context].promptWithArpeggio);
        expectEvents(dictation.feedbackEvents(item, params, noteDuration), entry[context].resolution);
      }
    }
  });
});

describe.skipIf(!fixtureExists("random.json"))("random fixture", () => {
  it("matches the SplitMix64 outputs", () => {
    const fixture = loadFixture<{ seed: string; outputs: string[] }[]>("random.json");
    expect(fixture.map((entry) => entry.seed)).toEqual(["0", "1", "42", "18446744073709551615"]);
    for (const entry of fixture) {
      const generator = new SeededRandomNumberGenerator(BigInt(entry.seed));
      expect(entry.outputs.map(() => generator.next().toString())).toEqual(entry.outputs);
    }
  });
});

interface RenderFixture {
  events: EventFixture[];
  sampleCount: number;
  stride: number;
  samples: number[];
  rms: number;
}

function expectRender(samples: Float32Array, fixture: RenderFixture): void {
  expect(samples).toHaveLength(fixture.sampleCount);
  const strided = fixture.samples.map((_, index) => samples[index * fixture.stride]);
  strided.forEach((sample, index) => expect(Math.abs(sample - fixture.samples[index])).toBeLessThanOrEqual(1e-4));
  const rms = Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
  expect(Math.abs(rms - fixture.rms)).toBeLessThanOrEqual(1e-4);
}

describe.skipIf(!fixtureExists("render.json"))("render fixture", () => {
  it("matches the Swift renderer's samples", () => {
    const fixture = loadFixture<RenderFixture>("render.json");
    expectRender(new ToneRenderer().render(fixture.events), fixture);
  });
});

interface SineNoteFixture {
  pitch: number;
  sampleRate: number;
  seconds: number;
  silence: number;
  decay: number;
}

/** A decaying sine after `silence` seconds of zeros, standing in for a recorded note. */
function sineNote({ pitch, sampleRate, seconds, silence, decay }: SineNoteFixture): RecordedNote {
  const hertz = frequency(pitch);
  const silentCount = Math.trunc(silence * sampleRate);
  const samples = Float32Array.from({ length: Math.trunc(seconds * sampleRate) }, (_, index) => {
    if (index < silentCount) return 0;
    const time = (index - silentCount) / sampleRate;
    return Math.sin(2 * Math.PI * hertz * time) * Math.exp(-decay * time);
  });
  return new RecordedNote(pitch, sampleRate, samples);
}

describe.skipIf(!fixtureExists("piano-render.json"))("piano render fixture", () => {
  it("matches the Swift piano renderer's samples", () => {
    const fixture = loadFixture<{ notes: SineNoteFixture[]; render: RenderFixture }>("piano-render.json");
    const piano = new PianoRenderer(new PianoSamples(fixture.notes.map(sineNote)));
    expectRender(piano.render(fixture.render.events), fixture.render);
  });
});

interface NoteSetsFixture {
  builtIns: { id: string; title: string; notes: PresetNote[]; degrees: ScaleDegree[] }[];
  normalization: { notes: PresetNote[]; normalized?: PresetNote[] }[];
  exercises: { noteSet: string; context: KeyContext; cadenceFrequency: CadenceFrequency; targetRange: KeyboardRange; identity: string }[];
}

describe.skipIf(!fixtureExists("note-sets.json"))("note sets fixture", () => {
  const fixture = () => loadFixture<NoteSetsFixture>("note-sets.json");

  it("matches the built-in note sets", () => {
    expect(builtInNoteSets).toEqual(fixture().builtIns);
  });

  it("matches normalization and validation", () => {
    for (const { notes, normalized } of fixture().normalization) {
      expect(makeNoteSet("case", "Case", notes)?.notes).toEqual(normalized);
    }
  });

  it("matches exercise identities", () => {
    const { exercises } = fixture();
    expect(exercises).toHaveLength(28);
    for (const { noteSet, context, cadenceFrequency, targetRange, identity } of exercises) {
      expect(exerciseIdentity(builtInNoteSet(noteSet)!, context, cadenceFrequency, targetRange)).toBe(identity);
    }
  });
});

interface CustomNoteSetsFixture {
  decoding: { stored: string; decoded: NoteSet[] }[];
  resolution: { customSets: NoteSet[]; cases: { id: string; resolved: string }[] };
  notes: { notes: PresetNote[]; defaultTitle: string; practiceKeyboardRanges?: KeyboardRange[] }[];
  keyboards: { tonic: number; range: KeyboardRange; lowest: number; highest: number }[];
  previews: { tonic: number; noteDuration: number; notes: PresetNote[]; events: EventFixture[] }[];
}

describe.skipIf(!fixtureExists("custom-note-sets.json"))("custom note sets fixture", () => {
  const fixture = () => loadFixture<CustomNoteSetsFixture>("custom-note-sets.json");

  it("matches decoding of stored sets", () => {
    for (const { stored, decoded } of fixture().decoding) expect(decodeCustomNoteSets(stored)).toEqual(decoded);
  });

  it("matches resolution by id", () => {
    const { customSets, cases } = fixture().resolution;
    for (const { id, resolved } of cases) expect(resolveNoteSet(id, customSets).id).toBe(resolved);
  });

  it("matches default titles and practice keyboard ranges", () => {
    for (const { notes, defaultTitle, practiceKeyboardRanges } of fixture().notes) {
      expect(defaultNoteSetTitle(notes)).toBe(defaultTitle);
      const noteSet = makeNoteSet("custom-case", "", notes);
      expect(noteSet && keyboardRanges.map((setting) => practiceKeyboardRange(setting, noteSet))).toEqual(practiceKeyboardRanges);
    }
  });

  it("matches the key-relative keyboard pitches", () => {
    for (const { tonic, range, lowest, highest } of fixture().keyboards) {
      expect(keyboardPitches(range, tonic)).toEqual({ lowest, highest });
    }
  });

  it("matches preview events", () => {
    for (const { tonic, noteDuration, notes, events } of fixture().previews) {
      expectEvents(noteSetPreviewEventsInKey(notes, tonic, noteDuration), events);
    }
  });
});

interface SessionHistoryFixture {
  records: unknown[];
  sessions: { exercise: string; ids: string[] }[];
  comparisons: { sessionID: string; comparison?: SessionComparison }[];
  movedDegrees: { exercise: string; moved: MovedDegree[] }[];
  trends: { exercise: string; points: TrendPoint[] }[];
}

describe.skipIf(!fixtureExists("session-history.json"))("session history fixture", () => {
  const fixture = () => loadFixture<SessionHistoryFixture>("session-history.json");
  const history = () => new SessionHistory(fixture().records.map((json) => parseSessionRecord(json)!));

  it("reads every record the Swift core wrote", () => {
    const { records } = fixture();
    expect(history().records.map(asVersion1)).toEqual(records);
  });

  it("matches the sessions of each exercise", () => {
    for (const { exercise, ids } of fixture().sessions) {
      expect(history().sessionsFor(exercise).map(({ id }) => id)).toEqual(ids);
    }
  });

  it("matches the comparisons", () => {
    const sessions = history();
    const { comparisons } = fixture();
    expect(comparisons.some(({ comparison }) => comparison?.isPersonalBest)).toBe(true);
    for (const [index, { sessionID, comparison }] of comparisons.entries()) {
      const record = sessions.records[index];
      expect(record.id).toBe(sessionID);
      expect(sessions.comparison(record)).toEqual(comparison);
    }
  });

  it("matches the moved degrees", () => {
    const { movedDegrees } = fixture();
    expect(movedDegrees.some(({ moved }) => moved.length > 1)).toBe(true);
    for (const { exercise, moved } of movedDegrees) expect(history().movedDegrees(exercise)).toEqual(moved);
  });

  it("matches the trends", () => {
    for (const { exercise, points } of fixture().trends) expect(history().trend(exercise)).toEqual(points);
  });
});

interface LevelFixture {
  id: string;
  title: string;
  notes: PresetNote[];
  degrees: number[];
  newNotes: PresetNote[];
  context: string;
  cadenceFrequency: string;
  targetRange: string;
  exercise: string;
  unlock: UnlockRule;
}

interface LevelsFixture {
  path: { id: string; title: string; locksLevels: boolean; levels: LevelFixture[] };
  windowLimits: typeof unlockWindowLimits;
  histories: { name: string; records: unknown[] }[];
  evaluations: {
    name: string;
    level: string;
    rule: UnlockRule;
    utcOffsetMinutes: number;
    history: string;
    window: string[];
    progress: UnlockProgress;
  }[];
  progressions: {
    name: string;
    utcOffsetMinutes: number;
    initialPassed: string[];
    history: string;
    steps: { session: string; newlyPassed: string[]; passed: string[]; suggested?: string }[];
  }[];
}

describe.skipIf(!fixtureExists("levels.json"))("levels fixture", () => {
  const fixture = () => loadFixture<LevelsFixture>("levels.json");
  const records = (name: string): SessionRecord[] =>
    fixture()
      .histories.find((history) => history.name === name)!
      .records.map((json) => parseSessionRecord(json)!);

  it("matches the built-in path", () => {
    const { path } = fixture();
    expect({ id: majorKeysPath.id, title: majorKeysPath.title, locksLevels: majorKeysPath.locksLevels }).toEqual({
      id: path.id,
      title: path.title,
      locksLevels: path.locksLevels,
    });
    expect(
      majorKeysPath.levels.map((level) => ({
        id: level.id,
        title: level.title,
        notes: level.noteSet.notes,
        degrees: level.noteSet.degrees,
        newNotes: level.newNotes,
        context: level.context,
        cadenceFrequency: level.cadenceFrequency,
        targetRange: level.targetRange,
        exercise: levelExercise(level),
        unlock: level.unlock,
      })),
    ).toEqual(path.levels);
  });

  it("matches the window limits", () => {
    expect(unlockWindowLimits).toEqual(fixture().windowLimits);
  });

  it("reads every record the Swift core wrote", () => {
    for (const { name, records: json } of fixture().histories) expect(records(name).map(asVersion1)).toEqual(json);
  });

  it("matches the unlock evaluations", () => {
    for (const { name, level: id, rule, utcOffsetMinutes, history, window, progress } of fixture().evaluations) {
      const level = { ...levelInPath(majorKeysPath, id)!, unlock: rule };
      const sessions = new SessionHistory(records(history));
      expect(unlockWindow(sessions, levelExercise(level), rule).map(({ id }) => id), name).toEqual(window);
      expect(unlockProgress(level, sessions, fixedUtcOffset(utcOffsetMinutes)), name).toEqual(progress);
    }
  });

  it("matches the path progressions", () => {
    for (const { name, utcOffsetMinutes, initialPassed, history, steps } of fixture().progressions) {
      const sessions = new SessionHistory();
      let progress: PathProgress = { passedLevelIDs: initialPassed };
      const replayed = records(history).map((record) => {
        sessions.add(record);
        const newlyPassed = newlyPassedLevels(progress, record, majorKeysPath, sessions, fixedUtcOffset(utcOffsetMinutes));
        progress = passLevels(progress, newlyPassed);
        const suggested = suggestedLevel(progress, majorKeysPath)?.id;
        return {
          session: record.id,
          newlyPassed: newlyPassed.map(({ id }) => id),
          passed: progress.passedLevelIDs,
          ...(suggested ? { suggested } : {}),
        };
      });
      expect(replayed, name).toEqual(steps);
    }
  });
});
