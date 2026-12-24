import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScaleDegree as D } from "../../src/core";
import type { ContextChoice, Lesson, Exercise, DictationParams, KeyContext, NoteEvent, RepeatedNotes, ScaleDegree } from "../../src/core";
import {
  arpeggioEvents,
  arpeggioPromptEvents,
  contextEvents,
  droneLevel,
  dronePitches,
  defaultNoteSet,
  degreeOf,
  dictation,
  parseSessionRecord,
  expectedPitches,
  heardNotes,
  fixedUtcOffset,
  coreExercises,
  exerciseIdentityOf,
  makeNoteSet,
  noteAnswers,
  noteEvent,
  noteEventEnd,
  notePitch,
  shiftedEvent,
  seededRandomSource,
  builtInNoteSet,
  scaleDegrees,
} from "../../src/core";
import { AppModel } from "../../src/app/appModel";
import { changeEvent } from "../../src/app/contracts";
import { PracticeSession, autoAdvancePause, lastNotePause, systemTimers } from "../../src/app/practiceSession";
import { FakePlayer, FakeStorage, lessonSessionRecord, passingSessions } from "./fakes";

function makeSession() {
  const player = new FakePlayer();
  const model = new AppModel(new FakeStorage(), player);
  model.setPracticeMode("free");
  // Questions can be answered at once; the tests of a new key's introduction turn it on.
  model.updateSettings({ playKeyArpeggio: false });
  const session = new PracticeSession(model, seededRandomSource(7n), systemTimers);
  let changes = 0;
  session.addEventListener(changeEvent, () => changes++);
  return { session, model, player, changes: () => changes };
}

const targetOf = (session: PracticeSession) => expectedPitches(session.item)[0];

const degreeAsked = (session: PracticeSession) => session.item.expected[0].degree;

const paramsFor = (context: KeyContext): DictationParams => ({ tones: defaultNoteSet, length: 1, context, cadenceFrequency: "every", range: "oneOctave" });

function promptOf(session: PracticeSession, context: KeyContext, noteDuration: number, withArpeggio = false) {
  return dictation.promptEvents(session.item, paramsFor(context), { noteDuration, withArpeggio });
}

/** The tests ask a cadence or a drone, never "random", unless they say so. */
function fixedContext(context: ContextChoice): KeyContext {
  if (context === "random") throw new Error("a fixed context was expected");
  return context;
}
/** The events without the drone, which the player sounds on its own. */
const notesOnly = (events: readonly NoteEvent[]) => events.filter(({ isSustained }) => !isSustained);

function wrongPitch(session: PracticeSession) {
  return targetOf(session) + 1;
}

beforeEach(() => vi.useFakeTimers());

/** Lets a new key's introduction play through, if one is playing. */
function finishIntroduction(session: PracticeSession): void {
  if (session.isIntroducingKey) vi.advanceTimersByTime(60_000);
}

/** Answers the item with `pitches`, its expected ones by default; a melody's given notes are played between them. */
function answerItem(session: PracticeSession, pitches: readonly number[] = expectedPitches(session.item)): void {
  const { blanks, key } = session.item;
  if (blanks === undefined) {
    for (const pitch of pitches) session.answer(pitch);
    return;
  }
  const answers = [...pitches];
  heardNotes(session.item).forEach((note, position) => session.answer(blanks.includes(position) ? answers.shift()! : notePitch(key, note)));
}
afterEach(() => vi.useRealTimers());

describe("PracticeSession", () => {
  it("plays the prompt once on start and is idempotent", async () => {
    const { session, model, player } = makeSession();
    model.updateSettings({ playKeyArpeggio: false });
    const { context, noteDuration } = model.settings;
    await session.start();
    await session.start();
    expect(player.played).toEqual([promptOf(session, fixedContext(context), noteDuration)]);
    expect(session.hasStarted).toBe(true);
  });

  it("replays context and target events", () => {
    const { session, model, player } = makeSession();
    const { context, noteDuration } = model.settings;
    session.replayContext();
    session.replayNote();
    expect(player.played).toEqual([
      contextEvents(session.item.key, fixedContext(context), noteDuration),
      dictation.replayEvents(session.item, paramsFor(fixedContext(context)), noteDuration),
    ]);
  });

  it("grades a correct answer, scores it and records statistics", () => {
    const { session, model } = makeSession();
    session.answer(targetOf(session));
    expect(session.isAnswered).toBe(true);
    expect(session.answeredCorrectly).toBe(true);
    expect(session.score.correct).toBe(1);
    expect(model.statistics.recordFor(degreeAsked(session)).correct).toBe(1);
  });

  it("grades a wrong answer and records the confusion", () => {
    const { session, model } = makeSession();
    const pitch = wrongPitch(session);
    session.answer(pitch);
    expect(session.answeredCorrectly).toBe(false);
    expect(session.score.streak).toBe(0);
    const confusions = model.statistics.recordFor(degreeAsked(session)).confusions;
    expect(confusions.get(degreeOf(session.item.key, pitch))).toBe(1);
  });

  it("plays and briefly lights a key pressed after answering, without grading it", () => {
    const { session, model, player } = makeSession();
    session.answer(targetOf(session));
    const pitch = wrongPitch(session);
    session.answer(pitch);
    expect(session.score.answered).toBe(1);
    expect(session.answeredPitch).toBe(targetOf(session));
    expect(model.statistics.recordFor(degreeAsked(session)).attempts).toBe(1);
    const duration = 1.5 * model.settings.noteDuration;
    expect(player.played.at(-1)).toEqual([noteEvent([pitch], 0, duration)]);
    expect([...session.litPitches]).toEqual([pitch]);
    vi.advanceTimersByTime(duration * 1000);
    expect(session.litPitches.size).toBe(0);
  });

  it("stops lighting the resolution when a key is pressed", () => {
    const { session, model } = makeSession();
    session.answer(targetOf(session));
    const pitch = wrongPitch(session);
    session.answer(pitch);
    const events = dictation.feedbackEvents(session.item, paramsFor(fixedContext(model.settings.context)), model.settings.noteDuration);
    vi.advanceTimersByTime(1.5 * model.settings.noteDuration * 1000 + 1);
    expect(session.litPitches.size).toBe(0);
    vi.advanceTimersByTime(events.at(-1)!.start * 1000 + 1000);
    expect(session.litPitches.size).toBe(0);
  });

  it("sounds the key pressed, then plays the resolution, lighting each event at its start time", () => {
    const { session, model, player, changes } = makeSession();
    // A wrong key, so each event lights different keys from the one before.
    const pressed = targetOf(session) + 1;
    session.answer(pressed);
    const feedback = dictation.feedbackEvents(session.item, paramsFor(fixedContext(model.settings.context)), model.settings.noteDuration);
    const events = lastNoteThenFeedback(pressed, feedback, model.settings.noteDuration);
    expect(player.played[0]).toEqual(events);
    expect(events[0]!.pitches).toEqual([pressed]);
    expect(session.litPitches.size).toBe(0);
    const afterAnswer = changes();

    vi.advanceTimersByTime(0);
    expect(session.litPitches).toEqual(new Set(events[0].pitches));
    let elapsed = 0;
    for (const event of events.slice(1)) {
      vi.advanceTimersByTime(event.start * 1000 - elapsed - 1);
      expect(session.litPitches).not.toEqual(new Set(event.pitches));
      vi.advanceTimersByTime(1);
      expect(session.litPitches).toEqual(new Set(event.pitches));
      elapsed = event.start * 1000;
    }
    expect(changes()).toBe(afterAnswer + events.length);
  });

  it("cancels pending lighting and resets state on next", () => {
    const { session, player } = makeSession();
    session.answer(targetOf(session));
    const previous = session.item;
    session.next();
    vi.advanceTimersByTime(10_000);
    expect(session.litPitches.size).toBe(0);
    expect(session.isAnswered).toBe(false);
    expect(session.item).not.toBe(previous);
    expect(player.played).toHaveLength(2);
  });

  describe("repeated notes", () => {
    const repeatRate = async (repeatedNotes: RepeatedNotes) => {
      const { session, model } = makeSession();
      model.updateSettings({ repeatedNotes, questionCount: null });
      await session.start();
      const degrees = [degreeAsked(session)];
      for (let index = 0; index < 3_000; index++) {
        session.next();
        degrees.push(degreeAsked(session));
      }
      return degrees.slice(1).filter((degree, index) => degree === degrees[index]).length / (degrees.length - 1);
    };

    it("never repeats when set to Never", async () => {
      expect(await repeatRate("never")).toBe(0);
    });

    it("repeats about one time in three with Do, Mi, Sol when set to Any time", async () => {
      expect(Math.abs((await repeatRate("anyTime")) - 1 / 3)).toBeLessThan(0.03);
    });

    it("applies a change from the next question", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ repeatedNotes: "never", questionCount: null });
      await session.start();
      let previous = degreeAsked(session);
      for (let index = 0; index < 100; index++) {
        session.next();
        expect(degreeAsked(session)).not.toBe(previous);
        previous = degreeAsked(session);
      }
      model.updateSettings({ repeatedNotes: "anyTime" });
      const degrees = [previous];
      for (let index = 0; index < 300; index++) {
        session.next();
        degrees.push(degreeAsked(session));
      }
      expect(degrees.slice(1).some((degree, index) => degree === degrees[index])).toBe(true);
    });
  });

  describe("I arpeggio on a new key", () => {
    it("plays the cadence, the arpeggio, then the target on the first question", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ playKeyArpeggio: true });
      await session.start();
      const { context, noteDuration } = model.settings;
      expect(player.played).toEqual([promptOf(session, fixedContext(context), noteDuration, true)]);
    });

    it("lights each arpeggio key as it sounds and clears them when it ends", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ playKeyArpeggio: true, practiceKey: 0 });
      await session.start();
      const arpeggio = arpeggioPromptEvents(session.item.key, fixedContext(model.settings.context), model.settings.noteDuration);
      let elapsed = 0;
      const at = (seconds: number) => {
        vi.advanceTimersByTime(seconds * 1000 - elapsed);
        elapsed = seconds * 1000;
      };
      at(arpeggio[0]!.start - 0.01);
      expect(session.litPitches.size).toBe(0);
      at(arpeggio[0]!.start + 0.01);
      expect([...session.litPitches]).toEqual([60]);
      at(arpeggio[1]!.start + 0.01);
      expect([...session.litPitches]).toEqual([64]);
      at(arpeggio[3]!.start + 0.01);
      expect([...session.litPitches]).toEqual([72]);
      at(Math.max(...arpeggio.map(noteEventEnd)) + 0.01);
      expect(session.litPitches.size).toBe(0);
    });

    it("plays only when the key changes", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ playKeyArpeggio: true });
      await session.start();
      const { context, noteDuration } = model.settings;
      const prompts = [session.item];
      for (let index = 1; index < 12; index++) {
        session.next();
        prompts.push(session.item);
      }
      prompts.forEach((item, index) => {
        const isNewKey = index === 0 || item.key !== prompts[index - 1]!.key;
        expect(player.played[index]).toEqual(dictation.promptEvents(item, paramsFor(fixedContext(context)), { noteDuration, withArpeggio: isNewKey }));
      });
      expect(prompts.some((question, index) => index > 0 && question.key !== prompts[index - 1]!.key)).toBe(true);
    });

    it("plays again for the first question of the next session", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ playKeyArpeggio: true, practiceKey: 5 });
      await session.start();
      session.next();
      session.end();
      session.reset();
      await session.start();
      const lengths = player.played.map((events) => events.length);
      expect(lengths[0]).toBe(lengths[2]);
      expect(lengths[1]).toBeLessThan(lengths[0]!);
    });

    it("is on by default", async () => {
      const player = new FakePlayer();
      const model = new AppModel(new FakeStorage(), player);
      model.setPracticeMode("free");
      const session = new PracticeSession(model, seededRandomSource(7n), systemTimers);
      await session.start();
      expect(player.played).toEqual([
        promptOf(session, fixedContext(model.settings.context), model.settings.noteDuration, true),
      ]);
    });

    it("is skipped when turned off", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ playKeyArpeggio: false });
      await session.start();
      expect(player.played).toEqual([promptOf(session, fixedContext(model.settings.context), model.settings.noteDuration)]);
    });

    it.each(["cadence", "drone"] as const)("keeps the question back until the arpeggio has played, after a %s", async (context) => {
      const { session, model, player, changes } = makeSession();
      model.updateSettings({ playKeyArpeggio: true, context });
      await session.start();
      expect(session.isIntroducingKey).toBe(true);
      const arpeggio = arpeggioPromptEvents(session.item.key, context, model.settings.noteDuration);
      const end = Math.max(...arpeggio.map(noteEventEnd)) * 1000;
      vi.advanceTimersByTime(end - 10);
      expect(session.isIntroducingKey).toBe(true);
      const before = changes();
      vi.advanceTimersByTime(20);
      expect(session.isIntroducingKey).toBe(false);
      expect(changes()).toBeGreaterThan(before);
      expect(player.played).toHaveLength(1);
    });

    it("ignores keys during the introduction, so they neither answer nor cut it", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ playKeyArpeggio: true });
      await session.start();
      session.answer(targetOf(session));
      expect(session.isAnswered).toBe(false);
      expect(player.played).toHaveLength(1);
      finishIntroduction(session);
      session.answer(targetOf(session));
      expect(session.answeredCorrectly).toBe(true);
    });

    it("introduces only new keys, and none with the setting off", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ playKeyArpeggio: true, questionCount: null });
      await session.start();
      const introduced = [session.isIntroducingKey];
      for (let index = 1; index < 10; index++) {
        session.next();
        introduced.push(session.isIntroducingKey);
      }
      expect(introduced.flatMap((isIntroducing, index) => (isIntroducing ? [index] : []))).toEqual([0, 5]);
      session.end();
      session.reset();
      model.updateSettings({ playKeyArpeggio: false });
      await session.start();
      expect(session.isIntroducingKey).toBe(false);
    });

    it("ends the introduction early on a replay, or when the session ends", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ playKeyArpeggio: true });
      await session.start();
      session.replayNote();
      expect(session.isIntroducingKey).toBe(false);
      session.reset();
      await session.start();
      expect(session.isIntroducingKey).toBe(true);
      session.end();
      expect(session.isIntroducingKey).toBe(false);
    });

    it("replays the arpeggio on its own, lighting the keys", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ practiceKey: 0 });
      await session.start();
      session.replayArpeggio();
      expect(player.played.at(-1)).toEqual(arpeggioEvents(0, model.settings.noteDuration));
      vi.advanceTimersByTime(1);
      expect([...session.litPitches]).toEqual([60]);
      vi.advanceTimersByTime(60_000);
      expect(session.litPitches.size).toBe(0);
    });
  });

  describe("auto-advance", () => {
    const playedEnd = (player: { played: readonly (readonly NoteEvent[])[] }) => Math.max(...player.played.at(-1)!.map((event) => event.start + event.duration));

    it("goes to the next question a pause after the resolution ends", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ autoAdvance: true });
      await session.start();
      session.answer(targetOf(session));
      const wait = (playedEnd(player) + autoAdvancePause) * 1000;
      vi.advanceTimersByTime(wait - 10);
      expect(session.questionNumber).toBe(1);
      vi.advanceTimersByTime(20);
      expect(session.questionNumber).toBe(2);
      expect(session.isAnswered).toBe(false);
    });

    it("stays on the answered question when off", async () => {
      const { session } = makeSession();
      await session.start();
      session.answer(targetOf(session));
      vi.advanceTimersByTime(60_000);
      expect(session.questionNumber).toBe(1);
      expect(session.isAnswered).toBe(true);
    });

    it("waits for a key pressed or a replay after answering", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ autoAdvance: true });
      await session.start();
      session.answer(targetOf(session));
      vi.advanceTimersByTime(playedEnd(player) * 1000 - 10);
      session.answer(targetOf(session) + 2);
      const noteWait = (1.5 * model.settings.noteDuration + autoAdvancePause) * 1000;
      vi.advanceTimersByTime(noteWait - 10);
      expect(session.questionNumber).toBe(1);
      session.replayNote();
      vi.advanceTimersByTime(noteWait - 10);
      expect(session.questionNumber).toBe(1);
      vi.advanceTimersByTime(60_000);
      expect(session.questionNumber).toBe(2);
    });

    it("finishes after the last question and does nothing once ended", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ autoAdvance: true, questionCount: 10 });
      await session.start();
      for (let index = 0; index < 10; index++) {
        session.answer(targetOf(session));
        vi.advanceTimersByTime(60_000);
      }
      expect(session.isFinished).toBe(true);
      expect(session.score.answered).toBe(10);

      session.reset();
      await session.start();
      session.answer(targetOf(session));
      session.end();
      vi.advanceTimersByTime(60_000);
      expect(session.isFinished).toBe(true);
      expect(session.questionNumber).toBe(1);
    });
  });

  it("starts in the chosen key with the chosen question limit", async () => {
    const { session, model } = makeSession();
    model.updateSettings({ practiceKey: 7, questionCount: 10 });
    await session.start();
    expect(session.item.key).toBe(7);
    expect(session.questionCount).toBe(10);
    expect(session.questionNumber).toBe(1);
    session.next();
    expect(session.item.key).toBe(7);
    expect(session.questionNumber).toBe(2);
  });

  it("asks five questions in each key, from the first question of every session", async () => {
    for (let seed = 1n; seed < 10n; seed++) {
      const model = new AppModel(new FakeStorage(), new FakePlayer());
      model.updateSettings({ questionCount: 20 });
      const session = new PracticeSession(model, seededRandomSource(seed), systemTimers);
      for (let round = 0; round < 2; round++) {
        await session.start();
        const keys = [session.item.key];
        for (let index = 1; index < 20; index++) {
          session.next();
          keys.push(session.item.key);
        }
        for (let block = 0; block < 20; block += 5) {
          expect(new Set(keys.slice(block, block + 5)).size, `seed ${seed}, block at ${block}`).toBe(1);
        }
        session.next();
        expect(session.isFinished).toBe(true);
        session.reset();
      }
    }
  });

  it("starts in a random key by default", async () => {
    const keys = new Set<number>();
    for (let seed = 1n; seed < 20n; seed++) {
      const model = new AppModel(new FakeStorage(), new FakePlayer());
      const session = new PracticeSession(model, seededRandomSource(seed), systemTimers);
      await session.start();
      keys.add(session.item.key);
    }
    expect(keys.size).toBeGreaterThan(1);
  });

  it("finishes on next after the last question", async () => {
    const { session, model, player } = makeSession();
    model.updateSettings({ questionCount: 10 });
    await session.start();
    for (let number = 1; number < 10; number++) {
      session.answer(targetOf(session));
      session.next();
    }
    expect(session.questionNumber).toBe(10);
    session.answer(targetOf(session));
    expect(session.isFinished).toBe(false);
    const played = player.played.length;
    session.next();
    expect(session.isFinished).toBe(true);
    expect(session.questionNumber).toBe(10);
    expect(session.score.answered).toBe(10);
    expect(player.played).toHaveLength(played);
  });

  it("never finishes by itself when unlimited", async () => {
    const { session, model } = makeSession();
    model.updateSettings({ questionCount: null });
    await session.start();
    for (let index = 0; index < 100; index++) session.next();
    expect(session.isFinished).toBe(false);
    expect(session.questionNumber).toBe(101);
  });

  it("ends early, stopping playback and lighting", async () => {
    const { session, player, changes } = makeSession();
    const stop = vi.spyOn(player, "stop");
    await session.start();
    session.answer(targetOf(session));
    vi.advanceTimersByTime(0);
    const before = changes();
    session.end();
    vi.advanceTimersByTime(10_000);
    expect(session.isFinished).toBe(true);
    expect(session.litPitches.size).toBe(0);
    expect(stop).toHaveBeenCalledTimes(1);
    expect(changes()).toBe(before + 1);
  });

  it("ignores end before start and after finishing", async () => {
    const { session, changes } = makeSession();
    session.end();
    expect(session.isFinished).toBe(false);
    await session.start();
    session.end();
    const count = changes();
    session.end();
    expect(changes()).toBe(count);
  });

  it("resets to not started and scores afresh on the next start", async () => {
    const { session, model } = makeSession();
    await session.start();
    session.answer(targetOf(session));
    session.end();
    session.reset();
    expect(session.hasStarted).toBe(false);
    expect(session.isFinished).toBe(false);
    model.updateSettings({ questionCount: 30 });
    await session.start();
    expect(session.score.answered).toBe(0);
    expect(session.questionCount).toBe(30);
    expect(session.questionNumber).toBe(1);
    expect(session.isAnswered).toBe(false);
  });

  it("takes up a note set change on next", () => {
    const { session, model } = makeSession();
    model.updateSettings({ noteSetID: "chromatic" });
    const degrees = new Set<number>();
    for (let index = 0; index < 60; index++) {
      session.next();
      degrees.add(degreeAsked(session));
    }
    expect(degrees.size).toBeGreaterThan(3);
  });

  it("asks only the notes of a custom note set", async () => {
    const { session, model } = makeSession();
    model.saveNoteSet(makeNoteSet("custom-a", "Mi, Fa, Ti", [{ degree: 4, octave: 0 }, { degree: 5, octave: 0 }, { degree: 11, octave: 0 }])!);
    await session.start();
    const degrees = new Set<number>();
    for (let index = 0; index < 30; index++) {
      degrees.add(degreeAsked(session));
      session.next();
    }
    expect([...degrees].sort((a, b) => a - b)).toEqual([4, 5, 11]);
  });

  it("dispatches a change event for start, answer and next", () => {
    const { session, changes } = makeSession();
    void session.start();
    expect(changes()).toBe(1);
    session.next();
    expect(changes()).toBe(2);
  });
});

describe("session recording", () => {
  const startTime = Date.parse("2026-12-19T10:00:00.000Z");

  function makeRecordedSession(storage = new FakeStorage()) {
    let now = startTime;
    const model = new AppModel(storage, new FakePlayer());
    model.setPracticeMode("free");
    model.updateSettings({ playKeyArpeggio: false });
    const session = new PracticeSession(model, seededRandomSource(7n), systemTimers, () => now);
    const promptLength = () => {
      const { context, noteDuration, playKeyArpeggio } = model.settings;
      const isFirst = session.questionNumber === 1;
      return Math.max(...promptOf(session, fixedContext(context), noteDuration, playKeyArpeggio && isFirst).map(noteEventEnd));
    };
    return { model, session, storage, promptLength, advance: (seconds: number) => (now += seconds * 1000) };
  }

  async function answerAll(session: PracticeSession, count: number) {
    for (let index = 0; index < count; index++) {
      finishIntroduction(session);
      session.answer(targetOf(session));
      session.next();
    }
  }

  it("records a completed session with its settings and answers", async () => {
    const { model, session, advance } = makeRecordedSession();
    model.updateSettings({ questionCount: 10, practiceKey: 5, playKeyArpeggio: true });
    await session.start();
    const first = session.item;
    advance(60);
    await answerAll(session, 10);
    const record = session.sessionRecord!;
    expect(session.isFinished).toBe(true);
    expect(model.sessionHistory.records).toEqual([record]);
    expect(record.startedAt).toBe("2026-12-19T10:00:00.000Z");
    expect(record.endedAt).toBe("2026-12-19T10:01:00.000Z");
    expect(record.exercise).toBe("dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave");
    expect(record.endedEarly).toBe(false);
    expect(record.settings).toEqual({
      noteSet: { id: "doMiSol", title: "Do, Mi, Sol", notes: model.noteSet.notes },
      context: "cadence",
      cadenceFrequency: "every",
      keyboardRange: "oneOctave",
      practiceKey: 5,
      questionCount: 10,
      playKeyArpeggio: true,
    });
    expect(noteAnswers(record)).toHaveLength(10);
    expect(noteAnswers(record)[0]).toMatchObject({ key: 5, degree: first.expected[0].degree, octave: first.expected[0].octave, answered: first.expected[0].degree });
  });

  it("leaves out a random key and an unlimited length, and isn't ended early when unlimited", async () => {
    const { model, session } = makeRecordedSession();
    model.updateSettings({ questionCount: null });
    await session.start();
    await answerAll(session, 3);
    session.end();
    const { settings, endedEarly } = session.sessionRecord!;
    expect(settings).not.toHaveProperty("practiceKey");
    expect(settings).not.toHaveProperty("questionCount");
    expect(endedEarly).toBe(false);
  });

  it("records each answer as a one-note attempt of the exercise", async () => {
    const { model, session } = makeRecordedSession();
    model.updateSettings({ context: "drone" });
    await session.start();
    const { key, expected } = session.item;
    session.answer(targetOf(session) + 1);
    session.end();
    expect(session.sessionRecord!.version).toBe(2);
    expect(session.sessionRecord!.attempts).toEqual([
      {
        exercise: "dictation|0.0,4.0,7.0|len1|drone|every|oneOctave",
        type: "dictation",
        difficulty: 2,
        key,
        given: [],
        expected,
        answered: [degreeOf(key, targetOf(session) + 1)],
        replays: 0,
        seconds: 0,
      },
    ]);
  });

  it("records the answered degree of a wrong answer", async () => {
    const { session } = makeRecordedSession();
    await session.start();
    const { key } = session.item;
    const target = targetOf(session);
    session.answer(target + 1);
    session.end();
    expect(noteAnswers(session.sessionRecord!)[0].answered).toBe(degreeOf(key, target + 1));
  });

  it("records a session ended early with at least one answer", async () => {
    const { model, session } = makeRecordedSession();
    await session.start();
    session.answer(targetOf(session));
    session.next();
    session.end();
    expect(session.sessionRecord).toMatchObject({ endedEarly: true });
    expect(noteAnswers(session.sessionRecord!)).toHaveLength(1);
    expect(model.sessionHistory.records).toHaveLength(1);
  });

  it("records nothing when ended without answers", async () => {
    const { model, session } = makeRecordedSession();
    await session.start();
    session.next();
    session.end();
    expect(session.sessionRecord).toBeUndefined();
    expect(model.sessionHistory.records).toEqual([]);
  });

  it("forgets the last record when the next session starts", async () => {
    const { session } = makeRecordedSession();
    await session.start();
    session.answer(targetOf(session));
    session.end();
    session.reset();
    await session.start();
    expect(session.sessionRecord).toBeUndefined();
  });

  it("counts replays of the note, the key and the arpeggio before answering only", async () => {
    const { session } = makeRecordedSession();
    await session.start();
    session.replayNote();
    session.replayContext();
    session.replayArpeggio();
    session.answer(targetOf(session));
    session.replayNote();
    session.next();
    session.answer(targetOf(session));
    session.end();
    expect(noteAnswers(session.sessionRecord!).map(({ replays }) => replays)).toEqual([3, 0]);
  });

  it("times each answer from the end of its prompt, to a tenth of a second", async () => {
    const { model, session, promptLength, advance } = makeRecordedSession();
    model.updateSettings({ playKeyArpeggio: true });
    await session.start();
    finishIntroduction(session);
    advance(promptLength() + 1.26);
    session.answer(targetOf(session));
    advance(5);
    session.next();
    advance(promptLength() + 0.04);
    session.answer(targetOf(session));
    session.end();
    expect(noteAnswers(session.sessionRecord!).map(({ seconds }) => seconds)).toEqual([1.3, 0]);
  });

  it("times an answer over a drone from the end of the prompt's notes, not of the drone", async () => {
    const { model, session, advance } = makeRecordedSession();
    model.updateSettings({ context: "drone", playKeyArpeggio: false });
    await session.start();
    const { noteDuration } = model.settings;
    advance(Math.max(...notesOnly(promptOf(session, "drone", noteDuration)).map(noteEventEnd)) + 1.3);
    session.answer(targetOf(session));
    session.end();
    expect(noteAnswers(session.sessionRecord!)[0].seconds).toBe(1.3);
  });

  it("times an answer given during the prompt as zero", async () => {
    const { session, promptLength, advance } = makeRecordedSession();
    await session.start();
    advance(promptLength() / 2);
    session.answer(targetOf(session));
    session.end();
    expect(noteAnswers(session.sessionRecord!)[0].seconds).toBe(0);
  });

  it("splits the session when other notes are chosen mid-session", async () => {
    const { model, session, advance } = makeRecordedSession();
    model.updateSettings({ questionCount: 10 });
    await session.start();
    session.answer(targetOf(session));
    model.updateSettings({ noteSetID: "doReMiFa" });
    session.next();
    advance(30);
    session.answer(targetOf(session));
    session.end();
    const [before, after] = model.sessionHistory.records;
    expect(model.sessionHistory.records).toHaveLength(2);
    expect(before).toMatchObject({ exercise: "dictation|0.0,4.0,7.0|len1|cadence|every|oneOctave", endedEarly: true });
    expect(noteAnswers(before)).toHaveLength(1);
    expect(after).toMatchObject({ exercise: "dictation|0.0,2.0,4.0,5.0|len1|cadence|every|oneOctave", startedAt: "2026-12-19T10:00:30.000Z" });
    expect(after.settings.noteSet.id).toBe("doReMiFa");
    expect(session.sessionRecord).toEqual(after);
  });

  it("saves the history so a new model loads it", async () => {
    const storage = new FakeStorage();
    const { session } = makeRecordedSession(storage);
    await session.start();
    session.answer(targetOf(session));
    session.end();
    expect(new AppModel(storage, new FakePlayer()).sessionHistory.records).toEqual([session.sessionRecord]);
  });
});

/** What a melody's last key plays: its own note, then the feedback a pause later. */
function lastNoteThenFeedback(last: number, feedback: readonly NoteEvent[], duration: number): NoteEvent[] {
  const length = 1.5 * duration;
  return [noteEvent([last], 0, length), ...feedback.map((event) => shiftedEvent(event, length + lastNotePause))];
}

/** What the key completing a right answer plays: its own note, then the resolution to do in tempo, a note's length later. */
function rightNoteThenResolution(last: number, resolution: readonly NoteEvent[], duration: number): NoteEvent[] {
  return [noteEvent([last], 0, duration), ...resolution.map((event) => shiftedEvent(event, duration))];
}

describe("filling in missing notes", () => {
  const note = (degree: number) => ({ degree: degree as ScaleDegree, octave: 0 });
  const pitch = (degree: number) => notePitch(0, note(degree));
  const ms = (seconds: number) => seconds * 1000;

  /** A started free practice session whose item is `melody` in C with `blanks` missing. */
  async function startFillIn(blanks: number[], melody = [0, 4, 7]) {
    const made = makeSession();
    made.model.updateSettings({ notesPerQuestion: melody.length, missingNotes: blanks.length, noteSetID: "diatonic", playKeyArpeggio: false, context: "cadence" });
    await made.session.start();
    const notes = melody.map(note);
    made.session.item = { id: "fill", key: 0, given: notes.filter((_, index) => !blanks.includes(index)), expected: blanks.map((index) => notes[index]), melody: notes, blanks };
    const params: DictationParams = { tones: made.model.noteSet, length: melody.length, missing: blanks.length, context: "cadence", cadenceFrequency: "every", range: "oneOctave" };
    return { ...made, params, d: made.model.settings.noteDuration };
  }

  it("asks a fill-in item from free practice's Missing notes, and every note when they aren't fewer", async () => {
    const made = makeSession();
    made.model.updateSettings({ notesPerQuestion: 3, missingNotes: 1, noteSetID: "doMiSolDo" });
    await made.session.start();
    expect(made.session.item.blanks).toHaveLength(1);
    expect(made.session.item.melody).toHaveLength(3);
    expect(made.session.instruction).toBe("Fill in the missing note");
    expect(made.session.melodySlots.filter(({ given }) => given !== undefined)).toHaveLength(2);
    made.model.updateSettings({ missingNotes: 3 });
    made.session.next();
    expect(made.session.item.blanks).toBeUndefined();
    expect(made.session.waitingSlot).toBeUndefined();
    expect(made.session.instruction).toBe("Play the 3 notes");
  });

  it("expects the first note from the start of the question, and nothing before the session starts", async () => {
    const { session } = makeSession();
    expect(session.waitingSlot).toBeUndefined();
    const started = await startFillIn([1]);
    expect(started.session.waitingSlot).toBe(0);
  });

  it("credits a partly right answer with its share of the missing notes", async () => {
    const { session } = await startFillIn([1, 2]);
    answerItem(session, [pitch(4), pitch(5)]);
    expect(session.answeredCorrectly).toBe(false);
    expect(session.score).toMatchObject({ answered: 1, correct: 0, credit: 0.5, streak: 0 });
  });

  it("plays nothing by itself after the melody", async () => {
    const { session, player } = await startFillIn([1]);
    vi.advanceTimersByTime(60_000);
    expect(player.played).toHaveLength(1);
    expect(session.waitingSlot).toBe(0);
    expect(session.isAnswered).toBe(false);
  });

  it("counts the melody as playing from the key context to its last note, or until a key cuts it", async () => {
    const { session, player } = await startFillIn([1]);
    expect(session.isMelodyPlaying).toBe(true);
    vi.advanceTimersByTime(ms(Math.max(...player.played[0].map(noteEventEnd))) + 1);
    expect(session.isMelodyPlaying).toBe(false);
    session.replayNote();
    vi.advanceTimersByTime(1);
    expect(session.playingSlot).toBe(0);
    session.answer(pitch(0));
    expect(session.isMelodyPlaying).toBe(false);
    vi.advanceTimersByTime(60_000);
    expect(session.playingSlot).toBeUndefined();
  });

  it("sounds a given note's key and moves on", async () => {
    const { session, player, d } = await startFillIn([1]);
    session.answer(pitch(0));
    expect(player.played.at(-1)).toEqual([noteEvent([pitch(0)], 0, 1.5 * d)]);
    expect(session.waitingSlot).toBe(1);
    expect(session.answerSlots).toEqual([undefined]);
  });

  it("sounds a wrong key at a given note without moving on or recording it", async () => {
    const { session, model, player } = await startFillIn([1]);
    session.answer(pitch(2));
    expect(player.played.at(-1)![0].pitches).toEqual([pitch(2)]);
    expect(session.waitingSlot).toBe(0);
    expect(session.answerSlots).toEqual([undefined]);
    expect(model.statistics.recordFor(D.one).attempts).toBe(0);
  });

  it("accepts a given note in another octave", async () => {
    const { session } = await startFillIn([1]);
    session.answer(pitch(0) + 12);
    expect(session.waitingSlot).toBe(1);
  });

  it("takes a right note at a blank, without marking it yet", async () => {
    const { session } = await startFillIn([1]);
    session.answer(pitch(0));
    session.answer(pitch(4));
    expect(session.answerSlots).toEqual([D.three]);
    expect(session.waitingSlot).toBe(2);
    expect(session.isAnswered).toBe(false);
    expect(session.noteResults).toEqual([]);
  });

  it("takes a wrong note at a blank and moves on, marking it at the end", async () => {
    const { session, player, params, d } = await startFillIn([1]);
    session.answer(pitch(0));
    session.answer(pitch(2));
    expect(session.waitingSlot).toBe(2);
    expect(session.noteResults).toEqual([]);
    session.answer(pitch(7));
    expect(session.noteResults.map(({ correct }) => correct)).toEqual([false]);
    const feedback = dictation.feedbackEvents(session.item, params, d);
    expect(player.played.at(-1)).toEqual(lastNoteThenFeedback(pitch(7), feedback, d));
  });

  it("takes blanks at the start and two in a row", async () => {
    const { session } = await startFillIn([0, 1]);
    session.answer(pitch(2));
    session.answer(pitch(4));
    expect(session.waitingSlot).toBe(2);
    session.answer(pitch(7));
    expect(session.isAnswered).toBe(true);
    expect(session.noteResults.map(({ correct }) => correct)).toEqual([false, true]);
  });

  it("grades on the key when the blank is the last note", async () => {
    const { session, player, d } = await startFillIn([2]);
    session.answer(pitch(0));
    session.answer(pitch(4));
    session.answer(pitch(7));
    expect(session.isAnswered).toBe(true);
    expect(session.answeredCorrectly).toBe(true);
    expect(session.waitingSlot).toBeUndefined();
    expect(player.played.at(-1)![0]).toEqual(noteEvent([pitch(7)], 0, d));
  });

  it.each([0, 12])("grades on a given last note pressed %i semitones up, resolving from it", async (octave) => {
    const { session, player, params, d } = await startFillIn([1]);
    session.answer(pitch(0));
    session.answer(pitch(4));
    session.answer(pitch(7) + octave);
    expect(session.answeredCorrectly).toBe(true);
    const resolution = dictation.feedbackEvents(session.item, params, d, pitch(7) + octave);
    expect(resolution.length).toBeGreaterThan(0);
    expect(player.played.at(-1)).toEqual(rightNoteThenResolution(pitch(7) + octave, resolution, d));
  });

  it("keeps waiting at a given last note until it is played", async () => {
    const { session } = await startFillIn([1]);
    for (const degree of [0, 4, 5]) session.answer(pitch(degree));
    expect(session.waitingSlot).toBe(2);
    expect(session.isAnswered).toBe(false);
  });

  it("counts only the missing notes in statistics", async () => {
    const { session, model } = await startFillIn([1]);
    for (const degree of [0, 4, 7]) session.answer(pitch(degree));
    expect(model.statistics.recordFor(D.three).attempts).toBe(1);
    expect(model.statistics.recordFor(D.one).attempts).toBe(0);
    expect(model.statistics.recordFor(D.five).attempts).toBe(0);
  });

  it("keeps the position and answers through replays", async () => {
    const { session } = await startFillIn([1]);
    session.answer(pitch(0));
    session.answer(pitch(4));
    session.replayNote();
    session.replayContext();
    session.replayArpeggio();
    vi.advanceTimersByTime(60_000);
    expect(session.waitingSlot).toBe(2);
    expect(session.answerSlots).toEqual([D.three]);
  });

  it("plays a given note when its slot is tapped without moving on, and a blank's only once answered", async () => {
    const { session, player } = await startFillIn([2]);
    const before = player.played.length;
    session.playSlot(2);
    expect(player.played.length).toBe(before);
    session.playSlot(0);
    expect(player.played.at(-1)![0].pitches).toEqual([pitch(0)]);
    expect(session.waitingSlot).toBe(0);
    for (const degree of [0, 4, 7]) session.answer(pitch(degree));
    session.playSlot(2);
    expect(player.played.at(-1)![0].pitches).toEqual([pitch(7)]);
  });

  it("starts the next question's melody from its first note", async () => {
    const { session } = await startFillIn([1]);
    session.answer(pitch(0));
    session.next();
    expect(session.waitingSlot).toBe(0);
    expect(session.answerSlots).toEqual([undefined]);
  });

  it("lights each slot as the melody sounds in the question", async () => {
    const { session, player } = await startFillIn([1]);
    const melody = notesOnly(player.played[0]).slice(-3);
    vi.advanceTimersByTime(ms(melody[1].start) + 1);
    expect(session.playingSlot).toBe(1);
    expect(session.litPitches.size).toBe(0);
  });
});

describe("dictation in free practice", () => {
  async function startDictation(length = 3) {
    const made = makeSession();
    made.model.updateSettings({ notesPerQuestion: length, noteSetID: "doMiSolDo", playKeyArpeggio: false });
    await made.session.start();
    return { ...made, melody: expectedPitches(made.session.item) };
  }

  const noteDuration = (model: AppModel) => model.settings.noteDuration;

  it("asks a melody of the chosen length with empty slots", async () => {
    const { session } = await startDictation(4);
    expect(session.exerciseType).toBe("dictation");
    expect(session.instruction).toBe("Play the 4 notes");
    expect(session.item.expected).toHaveLength(4);
    expect(session.answerSlots).toEqual([undefined, undefined, undefined, undefined]);
    expect(session.noteResults).toEqual([]);
  });

  it("fills the next slot with each key and plays the note, without grading yet", async () => {
    const { session, model, player, melody } = await startDictation();
    session.answer(melody[0] + 12);
    expect(session.answerSlots).toEqual([degreeOf(session.item.key, melody[0]), undefined, undefined]);
    expect(session.isAnswered).toBe(false);
    expect(session.answeredPitch).toBeUndefined();
    expect(session.score.answered).toBe(0);
    expect(model.statistics.recordFor(session.item.expected[0].degree).attempts).toBe(0);
    expect(player.played.at(-1)).toEqual([noteEvent([melody[0] + 12], 0, 1.5 * noteDuration(model))]);
    expect([...session.litPitches]).toEqual([melody[0] + 12]);
  });

  it("grades the melody when the last slot fills, scoring one item and recording each note", async () => {
    const { session, model, melody } = await startDictation();
    for (const pitch of melody) session.answer(pitch);
    expect(session.isAnswered).toBe(true);
    expect(session.answeredCorrectly).toBe(true);
    expect(session.noteResults.map(({ correct }) => correct)).toEqual([true, true, true]);
    expect(session.score).toMatchObject({ answered: 1, correct: 1 });
    const attempts = [...new Set(session.item.expected.map(({ degree }) => degree))].map((degree) => model.statistics.recordFor(degree).attempts);
    expect(attempts.reduce((sum, count) => sum + count, 0)).toBe(3);
  });

  it("plays the pressed last note, then only the steps on to do, when a melody is answered correctly", async () => {
    const { session, model, player, melody } = await startDictation();
    for (const pitch of melody) session.answer(pitch);
    expect(session.answeredCorrectly).toBe(true);
    const params: DictationParams = { tones: model.noteSet, length: 3, context: "cadence", cadenceFrequency: "every", range: "oneOctave" };
    const resolution = dictation.feedbackEvents(session.item, params, noteDuration(model), melody.at(-1)!);
    expect(resolution.length).toBeGreaterThan(0);
    expect(player.played.at(-1)).toEqual(rightNoteThenResolution(melody.at(-1)!, resolution, noteDuration(model)));
    expect(resolution[0]?.pitches).not.toEqual([melody.at(-1)]);
  });

  it("plays the pressed last note, then the right melody, when a melody is answered wrongly", async () => {
    const { session, model, player, melody } = await startDictation();
    const wrong = melody.map((pitch, index) => (index === 0 ? pitch : pitch + 1));
    for (const pitch of wrong) session.answer(pitch);
    expect(session.answeredCorrectly).toBe(false);
    const feedback = dictation.feedbackEvents(session.item, { tones: model.noteSet, length: 3, context: "cadence", cadenceFrequency: "every", range: "oneOctave" }, noteDuration(model));
    expect(player.played.at(-1)).toEqual(lastNoteThenFeedback(wrong.at(-1)!, feedback, noteDuration(model)));
  });

  it("sounds the key that fills the last slot, not the melody's first note, before the feedback", async () => {
    const { session, model, player, melody } = await startDictation();
    const wrong = melody.map((pitch, index) => (index === 0 ? pitch : pitch + 1));
    for (const pitch of wrong) session.answer(pitch);
    expect(player.played.slice(-3).map((events) => events[0]!.pitches)).toEqual([[wrong[0]], [wrong[1]], [wrong[2]]]);
    const last = player.played.at(-1)!;
    expect(last[0]).toEqual(noteEvent([wrong[2]], 0, 1.5 * noteDuration(model)));
    expect(last[1]!.start).toBeCloseTo(1.5 * noteDuration(model) + lastNotePause);
  });

  it("marks the wrong notes and counts the item wrong", async () => {
    const { session, melody } = await startDictation();
    session.answer(melody[0]);
    session.answer(melody[1] + 1);
    session.answer(melody[2]);
    expect(session.answeredCorrectly).toBe(false);
    expect(session.noteResults.map(({ correct }) => correct)).toEqual([true, false, true]);
    expect(session.score).toMatchObject({ answered: 1, correct: 0 });
  });

  it("only sounds keys pressed after the answer", async () => {
    const { session, melody } = await startDictation();
    for (const pitch of melody) session.answer(pitch);
    session.answer(melody[0] + 1);
    expect(session.score.answered).toBe(1);
    expect(session.answerSlots).toEqual(session.item.expected.map(({ degree }) => degree));
  });

  it("clears the slots for the next melody", async () => {
    const { session, melody } = await startDictation();
    for (const pitch of melody) session.answer(pitch);
    session.next();
    expect(session.answerSlots).toEqual([undefined, undefined, undefined]);
    expect(session.noteResults).toEqual([]);
    expect(session.isAnswered).toBe(false);
  });

  it("replays the melody alone, counting the replay", async () => {
    const { session, model, player } = await startDictation();
    session.replayNote();
    const params = { tones: model.noteSet, length: 3, context: fixedContext(model.settings.context), cadenceFrequency: "every" as const, range: "oneOctave" as const };
    expect(player.played.at(-1)).toEqual(dictation.replayEvents(session.item, params, noteDuration(model)));
    session.answer(expectedPitches(session.item)[0]);
    expect(player.played.at(-1)).not.toEqual(dictation.replayEvents(session.item, params, noteDuration(model)));
  });

  it("goes to the next question after the melody has played, with auto-advance on", async () => {
    const { session, model, melody } = await startDictation();
    model.updateSettings({ autoAdvance: true });
    const first = session.item;
    for (const pitch of melody) session.answer(pitch);
    vi.advanceTimersByTime(60_000);
    expect(session.questionNumber).toBe(2);
    expect(session.item).not.toBe(first);
  });

  it("records a dictation attempt with the melody and the degrees answered", async () => {
    const { session, melody } = await startDictation();
    session.answer(melody[0]);
    session.answer(melody[1] + 1);
    session.answer(melody[2]);
    session.end();
    const record = parseSessionRecord(JSON.parse(JSON.stringify(session.sessionRecord)))!;
    expect(record.exercise).toMatch(/^dictation\|0\.0,4\.0,7\.0,0\.1\|len3\\|cadence\|every\|oneOctave$/);
    expect(record.attempts).toHaveLength(1);
    expect(record.attempts[0]).toMatchObject({
      type: "dictation",
      difficulty: 3,
      expected: session.item.expected,
      answered: [degreeOf(session.item.key, melody[0]), degreeOf(session.item.key, melody[1] + 1), degreeOf(session.item.key, melody[2])],
    });
    expect(noteAnswers(record)).toHaveLength(3);
  });

  it("splits the session when the melody length changes mid-session", async () => {
    const { session, model, melody } = await startDictation();
    for (const pitch of melody) session.answer(pitch);
    model.updateSettings({ notesPerQuestion: 4 });
    session.next();
    for (const pitch of expectedPitches(session.item)) session.answer(pitch);
    session.end();
    expect(model.sessionHistory.records.map(({ exercise }) => exercise.split("|")[2])).toEqual(["len3", "len4"]);
  });

  it("asks the lesson's exercises on the path, whatever the notes per question", async () => {
    const model = new AppModel(new FakeStorage(), new FakePlayer());
    model.updateSettings({ notesPerQuestion: 4 });
    model.setPracticeMode("path");
    const session = new PracticeSession(model, seededRandomSource(7n), systemTimers);
    await session.start();
    expect(session.item.expected).toHaveLength(1);
  });

  it("asks one note with Notes per question at 1, answered by one key and resolved to do", async () => {
    const { session, model, player } = await startDictation(1);
    expect(session.instruction).toBe("Play the note");
    expect(session.item.expected).toHaveLength(1);
    session.answer(expectedPitches(session.item)[0]);
    expect(session.isAnswered).toBe(true);
    expect(session.answeredCorrectly).toBe(true);
    const params: DictationParams = { tones: model.noteSet, length: 1, context: "cadence", cadenceFrequency: "every", range: "oneOctave" };
    const pressed = expectedPitches(session.item)[0]!;
    expect(player.played.at(-1)).toEqual(rightNoteThenResolution(pressed, dictation.feedbackEvents(session.item, params, noteDuration(model), pressed), noteDuration(model)));
  });

  it("plays melodies over a drone: the prompt, the replay and the feedback on a wrong answer", async () => {
    const { session, model, player } = await startDictation(3);
    model.updateSettings({ context: "drone" });
    session.next();
    const melody = expectedPitches(session.item);
    const params: DictationParams = { tones: model.noteSet, length: 3, context: "drone", cadenceFrequency: "every", range: "oneOctave" };
    const options = { noteDuration: noteDuration(model), withArpeggio: false };
    expect(player.played.at(-1)).toEqual(notesOnly(dictation.promptEvents(session.item, params, options)));
    expect(player.drone).toEqual({ pitches: dronePitches(session.item.key), level: droneLevel });
    session.replayNote();
    expect(player.played.at(-1)).toEqual(notesOnly(dictation.replayEvents(session.item, params, noteDuration(model))));
    const wrong = melody.map((pitch, index) => (index === 0 ? pitch : pitch + 1));
    for (const pitch of wrong) session.answer(pitch);
    const feedback = notesOnly(dictation.feedbackEvents(session.item, params, noteDuration(model)));
    expect(player.played.at(-1)).toEqual(lastNoteThenFeedback(wrong.at(-1)!, feedback, noteDuration(model)));
    expect(player.played.flat().some(({ isSustained }) => isSustained)).toBe(false);
    expect(player.drone).toBeDefined();
    expect(session.sessionRecord).toBeUndefined();
  });
});

describe("path lessons", () => {
  const levels = scaleDegrees.lessons;
  const fa = levels[5];
  const drone = levels[12];

  function makeLevelSession(level = fa) {
    const model = new AppModel(new FakeStorage(), new FakePlayer(), fixedUtcOffset(0));
    model.selectLesson(level.id);
    const now = Date.parse("2026-12-19T12:00:00.000Z");
    const session = new PracticeSession(model, seededRandomSource(7n), systemTimers, () => now);
    return { model, session, player: model.player as FakePlayer };
  }

  async function answerAll(session: PracticeSession, count: number) {
    for (let index = 0; index < count; index++) {
      session.answer(targetOf(session));
      session.next();
    }
  }

  it("asks only the selected level's notes", async () => {
    const { model, session } = makeLevelSession();
    model.updateSettings({ noteSetID: "doMiSol" });
    await session.start();
    const degrees = new Set<number>();
    for (let index = 0; index < 60; index++) {
      degrees.add(degreeAsked(session));
      session.next();
    }
    expect(session.lesson).toBe(fa);
    expect([...degrees].sort((a, b) => a - b)).toEqual([...fa.tones.degrees]);
  });

  it("keeps the level's notes when the learner's note set changes mid-session", async () => {
    const { model, session } = makeLevelSession();
    await session.start();
    model.updateSettings({ noteSetID: "chromatic" });
    const degrees = new Set<number>();
    for (let index = 0; index < 60; index++) {
      session.next();
      degrees.add(degreeAsked(session));
    }
    expect([...degrees].sort((a, b) => a - b)).toEqual([...fa.tones.degrees]);
  });

  it("plays a drone for the drone level without changing the context setting", async () => {
    const { model, session, player } = makeLevelSession(drone);
    model.updateSettings({ playKeyArpeggio: false });
    await session.start();
    expect(player.played).toEqual([notesOnly(promptOf(session, "drone", model.settings.noteDuration))]);
    expect(player.drone?.pitches).toEqual(dronePitches(session.item.key));
    session.answer(targetOf(session));
    const feedback = dictation.feedbackEvents(session.item, paramsFor("drone"), model.settings.noteDuration, targetOf(session));
    expect(player.played.at(-1)).toEqual(rightNoteThenResolution(targetOf(session), notesOnly(feedback), model.settings.noteDuration));
    expect(player.dronesStarted).toHaveLength(1);
    expect(model.settings.context).toBe("cadence");
  });

  it("plays a cadence for a cadence level when the learner's setting is a drone", async () => {
    const { model, session, player } = makeLevelSession();
    model.updateSettings({ context: "drone", playKeyArpeggio: false });
    await session.start();
    expect(player.played).toEqual([promptOf(session, "cadence", model.settings.noteDuration)]);
  });

  it("passes the repeated notes setting to a level's questions", async () => {
    const { model, session } = makeLevelSession();
    model.updateSettings({ repeatedNotes: "never", questionCount: null });
    await session.start();
    let previous = degreeAsked(session);
    for (let index = 0; index < 100; index++) {
      session.next();
      expect(degreeAsked(session)).not.toBe(previous);
      previous = degreeAsked(session);
    }
  });

  it("records the lesson, its course, its notes and its exercise", async () => {
    const { model, session } = makeLevelSession(drone);
    await session.start();
    await answerAll(session, 2);
    session.end();
    const record = session.sessionRecord!;
    expect(record.exercise).toBe(exerciseIdentityOf(coreExercises(drone)[0]));
    expect(record.attempts[0].difficulty).toBe(coreExercises(drone)[0].difficulty);
    expect(record.settings).toMatchObject({
      lesson: drone.id,
      course: "scaleDegrees",
      noteSet: { id: drone.id, title: drone.tones.title, notes: drone.tones.notes },
      context: "drone",
      cadenceFrequency: "every",
    });
    expect(record.settings.level).toBeUndefined();
    expect(model.sessionHistory.records).toEqual([record]);
  });

  it("passes the level at the end of the session that meets its rule", async () => {
    const { model, session } = makeLevelSession(levels[0]);
    const [first, second] = passingSessions(levels[0]);
    model.recordSession(first);
    model.recordSession(second);
    model.updateSettings({ questionCount: 10 });
    await session.start();
    await answerAll(session, 10);
    expect(session.isFinished).toBe(true);
    expect(session.passedLessons).toEqual([levels[0]]);
    expect(model.courseProgress.passedLessonIDs).toEqual([levels[0].id]);
    expect(model.selectedLesson).toBe(levels[1]);
  });

  it("passes nothing for a session that doesn't meet the rule", async () => {
    const { model, session } = makeLevelSession(levels[0]);
    model.updateSettings({ questionCount: 10 });
    await session.start();
    await answerAll(session, 10);
    expect(session.passedLessons).toEqual([]);
    expect(model.courseProgress.passedLessonIDs).toEqual([]);
  });

  it("passes a level with the same notes in free practice", async () => {
    const { model, session } = makeLevelSession();
    const doMiSol = levels[1];
    const [first, second] = passingSessions(doMiSol);
    model.recordSession(first);
    model.recordSession(second);
    model.setPracticeMode("free");
    model.updateSettings({ noteSetID: "doMiSol", questionCount: 10 });
    await session.start();
    await answerAll(session, 10);
    expect(session.lesson).toBeUndefined();
    expect(session.sessionRecord!.settings).not.toHaveProperty("level");
    expect(session.passedLessons).toEqual([levels[0], doMiSol]);
    expect(model.courseProgress.passedLessonIDs).toEqual([levels[0].id, doMiSol.id]);
  });

  it("forgets the passed levels when the next session starts", async () => {
    const { model, session } = makeLevelSession(levels[0]);
    const [first, second] = passingSessions(levels[0]);
    model.recordSession(first);
    model.recordSession(second);
    model.updateSettings({ questionCount: 10 });
    await session.start();
    await answerAll(session, 10);
    session.reset();
    await session.start();
    expect(session.passedLessons).toEqual([]);
    expect(session.lesson).toBe(levels[1]);
  });
});

describe("planned blocks and degree weights", () => {
  const levels = scaleDegrees.lessons;
  const now = Date.parse("2026-12-20T12:00:00.000Z");

  /** An app model whose path practises `lesson`, which needn't belong to the course. */
  class LessonModel extends AppModel {
    constructor(private readonly lesson: Lesson) {
      super(new FakeStorage(), new FakePlayer(), fixedUtcOffset(0));
    }

    override get selectedLesson(): Lesson {
      return this.lesson;
    }
  }

  function identifyExercise(id: string, difficulty: number, context: KeyContext, core: boolean): Exercise {
    const params: DictationParams = { tones: builtInNoteSet("doMiSol")!, length: 1, context, cadenceFrequency: "every", range: "oneOctave" };
    return { id, type: "dictation", params, difficulty, core };
  }

  const cadence = identifyExercise("cadence", 1, "cadence", true);
  const drone = identifyExercise("drone", 2, "drone", false);
  const twoExerciseLesson: Lesson = {
    ...levels[1],
    id: "mixed",
    exercises: [cadence, drone],
    pass: { points: 1 },
    blockLength: 3,
  };

  /** Lesson 2 with its core exercise alone, one note after a cadence. */
  const oneNoteLesson: Lesson = { ...levels[1], exercises: coreExercises(levels[1]) };

  function pathSession(model: AppModel, seed = 7n) {
    model.setPracticeMode("path");
    model.updateSettings({ playKeyArpeggio: false });
    return new PracticeSession(model, seededRandomSource(seed), systemTimers, () => now);
  }

  /** The keys and notes of `count` items, moving on without answering. */
  function unansweredItems(session: PracticeSession, count: number) {
    return Array.from({ length: count }, (_, index) => {
      if (index > 0) session.next();
      return { key: session.item.key, expected: session.item.expected, exercise: session.lessonExercise?.id, isStretch: session.isStretch };
    });
  }

  function shareOf(degree: ScaleDegree, items: readonly { expected: readonly { degree: ScaleDegree }[] }[]): number {
    return items.filter(({ expected }) => expected[0].degree === degree).length / items.length;
  }

  it("asks a block of one of the lesson's exercises in one key, then a block in a new key", async () => {
    const model = new LessonModel(twoExerciseLesson);
    model.updateSettings({ questionCount: null });
    const session = pathSession(model);
    await session.start();
    const items = unansweredItems(session, 12);
    for (let start = 0; start < 12; start += 3) {
      const block = items.slice(start, start + 3);
      expect(new Set(block.map(({ exercise }) => exercise)).size).toBe(1);
      expect(new Set(block.map(({ key }) => key)).size).toBe(1);
      if (start > 0) expect(block[0].key).not.toBe(items[start - 1].key);
    }
    expect(new Set(items.map(({ exercise }) => exercise)).size).toBe(2);
  });

  it("marks the items of a stretch exercise", async () => {
    const model = new LessonModel(twoExerciseLesson);
    model.updateSettings({ questionCount: null });
    const session = pathSession(model);
    await session.start();
    const items = unansweredItems(session, 12);
    expect(items.some(({ isStretch }) => isStretch)).toBe(true);
    for (const { exercise, isStretch } of items) expect(isStretch).toBe(exercise === "drone");
  });

  it("records each attempt with its exercise's identity, type and difficulty, in one session", async () => {
    const model = new LessonModel(twoExerciseLesson);
    model.updateSettings({ questionCount: 6 });
    const session = pathSession(model);
    await session.start();
    const asked: (string | undefined)[] = [];
    for (let index = 0; index < 6; index++) {
      asked.push(session.lessonExercise?.id);
      session.answer(targetOf(session));
      session.next();
    }
    const record = session.sessionRecord!;
    const byID = new Map([cadence, drone].map((exercise) => [exercise.id, exercise]));
    expect(record.attempts.map(({ exercise, type, difficulty }) => ({ exercise, type, difficulty }))).toEqual(
      asked.map((id) => ({ exercise: exerciseIdentityOf(byID.get(id!)!), type: "dictation", difficulty: byID.get(id!)!.difficulty })),
    );
    expect(new Set(asked)).toEqual(new Set(["cadence", "drone"]));
    expect(record.exercise).toBe(exerciseIdentityOf(cadence));
    expect(model.sessionHistory.records).toEqual([record]);
  });

  it("asks a one-exercise lesson's exercise, never as a stretch, in blocks of the course's length", async () => {
    const model = new LessonModel(oneNoteLesson);
    model.updateSettings({ questionCount: null });
    const session = pathSession(model);
    await session.start();
    const items = unansweredItems(session, 15);
    expect(items.every(({ exercise, isStretch }) => exercise === "dictation1" && !isStretch)).toBe(true);
    for (let start = 0; start < 15; start += 5) expect(new Set(items.slice(start, start + 5).map(({ key }) => key)).size).toBe(1);
  });

  it("asks a one-exercise lesson exactly as free practice of the same notes when no degree is weighted", async () => {
    const withHistory = (): AppModel => {
      const model = new LessonModel(oneNoteLesson);
      model.recordSession(lessonSessionRecord("a", oneNoteLesson, "2026-12-19T09:00:00.000Z", 30));
      model.recordSession(lessonSessionRecord("b", oneNoteLesson, "2026-12-19T10:00:00.000Z", 30));
      model.updateSettings({ questionCount: null, noteSetID: "doMiSol" });
      return model;
    };
    const path = pathSession(withHistory(), 42n);
    const freeModel = withHistory();
    freeModel.setPracticeMode("free");
    const free = new PracticeSession(freeModel, seededRandomSource(42n), systemTimers, () => now);
    await path.start();
    await free.start();
    const strip = (items: ReturnType<typeof unansweredItems>) => items.map(({ key, expected }) => ({ key, expected }));
    expect(strip(unansweredItems(path, 40))).toEqual(strip(unansweredItems(free, 40)));
  });

  it("asks a lesson's new tone twice as often until it has 20 answers", async () => {
    const fresh = new LessonModel(oneNoteLesson);
    fresh.updateSettings({ questionCount: null, repeatedNotes: "anyTime" });
    const freshSession = pathSession(fresh, 3n);
    await freshSession.start();
    expect(Math.abs(shareOf(D.three, unansweredItems(freshSession, 3_000)) - 0.5)).toBeLessThan(0.03);

    const practised = new LessonModel(oneNoteLesson);
    practised.recordSession(lessonSessionRecord("a", oneNoteLesson, "2026-12-19T09:00:00.000Z", 60));
    practised.updateSettings({ questionCount: null, repeatedNotes: "anyTime" });
    const practisedSession = pathSession(practised, 3n);
    await practisedSession.start();
    expect(Math.abs(shareOf(D.three, unansweredItems(practisedSession, 3_000)) - 1 / 3)).toBeLessThan(0.03);
  });

  /** Free practice of Do, Mi, Sol whose history has do answered wrong 10 times. */
  function freeSessionWithWeakDo(weightWeakNotes: boolean) {
    const model = new AppModel(new FakeStorage(), new FakePlayer(), fixedUtcOffset(0));
    model.setPracticeMode("free");
    model.updateSettings({ questionCount: null, repeatedNotes: "anyTime", noteSetID: "doMiSol", weightWeakNotes });
    const record = lessonSessionRecord("weak", levels[1], "2026-12-19T09:00:00.000Z", 30);
    const weakDo = { ...record, attempts: record.attempts.map((attempt) => (attempt.expected[0].degree === D.one ? { ...attempt, answered: [D.two] } : attempt)) };
    model.recordSession(weakDo);
    return new PracticeSession(model, seededRandomSource(5n), systemTimers, () => now);
  }

  it("asks weak notes equally often in free practice with Weight weak notes off", async () => {
    const session = freeSessionWithWeakDo(false);
    await session.start();
    expect(Math.abs(shareOf(D.one, unansweredItems(session, 3_000)) - 1 / 3)).toBeLessThan(0.03);
  });

  it("asks weak notes more often in free practice with Weight weak notes on", async () => {
    const session = freeSessionWithWeakDo(true);
    await session.start();
    expect(Math.abs(shareOf(D.one, unansweredItems(session, 3_000)) - 1.5 / 3.5)).toBeLessThan(0.03);
  });

  it("weights a note missed within the session from the next item", async () => {
    const model = new AppModel(new FakeStorage(), new FakePlayer(), fixedUtcOffset(0));
    model.setPracticeMode("free");
    model.updateSettings({ questionCount: null, repeatedNotes: "anyTime", noteSetID: "doMiSol", weightWeakNotes: true, playKeyArpeggio: false });
    const session = new PracticeSession(model, seededRandomSource(9n), systemTimers, () => now);
    await session.start();
    let missedDo = 0;
    while (missedDo < 5) {
      const isDo = degreeAsked(session) === D.one;
      session.answer(isDo ? wrongPitch(session) : targetOf(session));
      if (isDo) missedDo += 1;
      session.next();
    }
    expect(model.sessionHistory.records).toEqual([]);
    expect(Math.abs(shareOf(D.one, unansweredItems(session, 3_000)) - 1.5 / 3.5)).toBeLessThan(0.03);
  });
});

describe("Scale degrees lessons", () => {
  const now = Date.parse("2026-12-20T12:00:00.000Z");

  async function lessonSession(questionCount: number | null, lesson = scaleDegrees.lessons[0]) {
    const model = new AppModel(new FakeStorage(), new FakePlayer(), fixedUtcOffset(0));
    model.updateSettings({ questionCount });
    model.selectLesson(lesson.id);
    const session = new PracticeSession(model, seededRandomSource(11n), systemTimers, () => now);
    await session.start();
    return { model, session };
  }

  it("asks only one note in lesson 1", async () => {
    const { model, session } = await lessonSession(null);
    expect(model.course).toBe(scaleDegrees);
    const seen = new Set<string>();
    for (let index = 0; index < 100; index++) {
      if (index > 0) session.next();
      seen.add(session.lessonExercise!.id);
      expect(session.item.expected).toHaveLength(1);
    }
    expect([...seen]).toEqual(["dictation1"]);
    expect(session.instruction).toBe("Play the note");
  });

  it("asks lesson 2's drone exercise, fill-in and 3-note melody as stretch blocks", async () => {
    const { session } = await lessonSession(null, scaleDegrees.lessons[1]);
    const seen = new Map<string, boolean>();
    for (let index = 0; index < 200; index++) {
      if (index > 0) session.next();
      seen.set(session.lessonExercise!.id, session.isStretch);
    }
    expect(seen).toEqual(new Map([["dictation1", false], ["dictation1Drone", true], ["dictation3Fill1", true], ["dictation3", true]]));
  });

  it("records a lesson's exercises in one session, with the lesson and the course", async () => {
    const { model, session } = await lessonSession(30, scaleDegrees.lessons[1]);
    const asked = new Set<string>();
    for (let index = 0; index < 30; index++) {
      asked.add(exerciseIdentityOf(session.lessonExercise!));
      answerItem(session);
      session.next();
    }
    const record = session.sessionRecord!;
    const lesson = scaleDegrees.lessons[1];
    expect(asked.size).toBeGreaterThan(1);
    expect(new Set(record.attempts.map(({ exercise }) => exercise))).toEqual(asked);
    expect(new Set(record.attempts.map(({ type }) => type))).toEqual(new Set(["dictation"]));
    expect(record.exercise).toBe(exerciseIdentityOf(lesson.exercises[0]));
    expect(record.settings).toMatchObject({ lesson: "scaleDegrees.2", course: "scaleDegrees" });
    expect(model.sessionHistory.records).toEqual([record]);
    expect(session.masteredExercises).toEqual([]);
  });
});

describe("the drone", () => {
  async function droneSession() {
    const made = makeSession();
    made.model.updateSettings({ context: "drone", playKeyArpeggio: false, practiceKey: 0 });
    await made.session.start();
    return made;
  }

  it("sounds on its own from the prompt, and carries on under answers, feedback and replays", async () => {
    const { session, player } = await droneSession();
    expect(player.drone).toEqual({ pitches: dronePitches(0), level: droneLevel });
    session.answer(wrongPitch(session));
    session.replayNote();
    session.answer(targetOf(session));
    expect(player.dronesStarted).toHaveLength(1);
    expect(player.drone).toBeDefined();
    expect(player.played.flat().some(({ isSustained }) => isSustained)).toBe(false);
  });

  it("carries on into the next question in the same key, and changes with the key", async () => {
    const { session, player, model } = makeSession();
    model.updateSettings({ context: "drone", playKeyArpeggio: false, questionCount: null });
    await session.start();
    const firstKey = session.item.key;
    session.next();
    expect(session.item.key).toBe(firstKey);
    expect(player.dronesStarted).toHaveLength(1);
    while (session.item.key === firstKey) session.next();
    expect(player.dronesStarted).toHaveLength(2);
    expect(player.drone?.pitches).toEqual(dronePitches(session.item.key));
  });

  it("stops at a cadence question", async () => {
    const { session, player, model } = await droneSession();
    model.updateSettings({ context: "cadence" });
    session.next();
    expect(player.drone).toBeUndefined();
  });

  it("starts again with the Key button", async () => {
    const { session, player } = await droneSession();
    session.replayContext();
    expect(player.dronesStarted).toHaveLength(2);
    expect(player.drone?.pitches).toEqual(dronePitches(0));
  });

  it("stops while the Practice tab is hidden, and sounds again on coming back", async () => {
    const { session, player } = await droneSession();
    session.setShown(false);
    expect(player.drone).toBeUndefined();
    session.setShown(true);
    expect(player.drone?.pitches).toEqual(dronePitches(0));
    session.setShown(true);
    expect(player.dronesStarted).toHaveLength(2);
  });

  it("doesn't sound on coming back to a cadence question or a finished session", async () => {
    const { session, player, model } = makeSession();
    await session.start();
    session.setShown(false);
    model.updateSettings({ context: "drone" });
    session.setShown(true);
    expect(player.drone).toBeUndefined();
    session.end();
    session.setShown(true);
    expect(player.drone).toBeUndefined();
  });

  it("stops when the session ends", async () => {
    const { session, player } = await droneSession();
    session.end();
    expect(player.drone).toBeUndefined();
  });
});

describe("a random key context in free practice", () => {
  async function randomSession() {
    const made = makeSession();
    made.model.updateSettings({ context: "random", playKeyArpeggio: false, questionCount: null });
    await made.session.start();
    return made;
  }

  /** The context of each question asked: a drone question sounds the drone, a cadence question doesn't. */
  function contextsAsked(session: PracticeSession, player: FakePlayer, count: number): string[] {
    const contexts: string[] = [];
    for (let index = 0; index < count; index++) {
      if (index > 0) session.next();
      contexts.push(player.drone === undefined ? "cadence" : "drone");
    }
    return contexts;
  }

  it("draws a cadence or a drone for each block of five, both coming up", async () => {
    const { session, player } = await randomSession();
    const contexts = contextsAsked(session, player, 60);
    expect(contexts).toHaveLength(60);
    for (let block = 0; block < 12; block++) {
      expect(new Set(contexts.slice(block * 5, block * 5 + 5)).size).toBe(1);
    }
    expect(new Set(contexts)).toEqual(new Set(["cadence", "drone"]));
  });

  it("records one session named for the random context, each attempt with its own context", async () => {
    const { session, model } = await randomSession();
    for (let index = 0; index < 40; index++) {
      if (index > 0) session.next();
      session.answer(targetOf(session));
    }
    session.end();
    const record = session.sessionRecord!;
    expect(model.sessionHistory.records).toEqual([record]);
    expect(record.exercise).toBe("dictation|0.0,4.0,7.0|len1|random|every|oneOctave");
    expect(record.settings.context).toBe("random");
    expect(new Set(record.attempts.map(({ exercise }) => exercise.split("|")[3]))).toEqual(new Set(["cadence", "drone"]));
  });

  it("asks the chosen context alone when it isn't random", async () => {
    const { session, model, player } = makeSession();
    model.updateSettings({ context: "drone", playKeyArpeggio: false });
    await session.start();
    expect(new Set(contextsAsked(session, player, 20))).toEqual(new Set(["drone"]));
    expect(session.sessionRecord).toBeUndefined();
  });
});
