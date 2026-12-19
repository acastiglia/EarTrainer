import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { arpeggioEvents, degreeOf, makeNoteSet, noteEvent, noteEventEnd, seededRandomSource } from "../../src/core";
import { AppModel } from "../../src/app/appModel";
import { changeEvent } from "../../src/app/contracts";
import { PracticeSession, autoAdvancePause, systemTimers } from "../../src/app/practiceSession";
import { FakePlayer, FakeStorage } from "./fakes";

function makeSession() {
  const player = new FakePlayer();
  const model = new AppModel(new FakeStorage(), player);
  const session = new PracticeSession(model, seededRandomSource(7n), systemTimers);
  let changes = 0;
  session.addEventListener(changeEvent, () => changes++);
  return { session, model, player, changes: () => changes };
}

function wrongPitch(session: PracticeSession) {
  return session.question.target + 1;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("PracticeSession", () => {
  it("plays the prompt once on start and is idempotent", async () => {
    const { session, model, player } = makeSession();
    const { context, noteDuration } = model.settings;
    await session.start();
    await session.start();
    expect(player.played).toEqual([session.question.promptEvents(context, noteDuration)]);
    expect(session.hasStarted).toBe(true);
  });

  it("replays context and target events", () => {
    const { session, model, player } = makeSession();
    const { context, noteDuration } = model.settings;
    session.replayContext();
    session.replayNote();
    expect(player.played).toEqual([
      session.question.contextEvents(context, noteDuration),
      session.question.targetEvents(context, noteDuration),
    ]);
  });

  it("grades a correct answer, scores it and records statistics", () => {
    const { session, model } = makeSession();
    session.answer(session.question.target);
    expect(session.isAnswered).toBe(true);
    expect(session.answeredCorrectly).toBe(true);
    expect(session.score.correct).toBe(1);
    expect(model.statistics.recordFor(session.question.degree).correct).toBe(1);
  });

  it("grades a wrong answer and records the confusion", () => {
    const { session, model } = makeSession();
    const pitch = wrongPitch(session);
    session.answer(pitch);
    expect(session.answeredCorrectly).toBe(false);
    expect(session.score.streak).toBe(0);
    const confusions = model.statistics.recordFor(session.question.degree).confusions;
    expect(confusions.get(degreeOf(session.question.key, pitch))).toBe(1);
  });

  it("plays and briefly lights a key pressed after answering, without grading it", () => {
    const { session, model, player } = makeSession();
    session.answer(session.question.target);
    const pitch = wrongPitch(session);
    session.answer(pitch);
    expect(session.score.answered).toBe(1);
    expect(session.answeredPitch).toBe(session.question.target);
    expect(model.statistics.recordFor(session.question.degree).attempts).toBe(1);
    const duration = 1.5 * model.settings.noteDuration;
    expect(player.played.at(-1)).toEqual([noteEvent([pitch], 0, duration)]);
    expect([...session.litPitches]).toEqual([pitch]);
    vi.advanceTimersByTime(duration * 1000);
    expect(session.litPitches.size).toBe(0);
  });

  it("stops lighting the resolution when a key is pressed", () => {
    const { session, model } = makeSession();
    session.answer(session.question.target);
    const pitch = wrongPitch(session);
    session.answer(pitch);
    const events = session.question.resolutionEvents(model.settings.context, model.settings.noteDuration);
    vi.advanceTimersByTime(1.5 * model.settings.noteDuration * 1000 + 1);
    expect(session.litPitches.size).toBe(0);
    vi.advanceTimersByTime(events.at(-1)!.start * 1000 + 1000);
    expect(session.litPitches.size).toBe(0);
  });

  it("plays the resolution and lights each event at its start time", () => {
    const { session, model, player, changes } = makeSession();
    session.answer(session.question.target);
    const events = session.question.resolutionEvents(model.settings.context, model.settings.noteDuration);
    expect(player.played[0]).toEqual(events);
    expect(session.litPitches.size).toBe(0);
    const afterAnswer = changes();

    vi.advanceTimersByTime(0);
    expect(session.litPitches).toEqual(new Set(events[0].pitches));
    for (const event of events.slice(1)) {
      vi.advanceTimersByTime(event.start * 1000 - 1);
      expect(session.litPitches).not.toEqual(new Set(event.pitches));
      vi.advanceTimersByTime(1);
      expect(session.litPitches).toEqual(new Set(event.pitches));
    }
    expect(changes()).toBe(afterAnswer + events.length);
  });

  it("cancels pending lighting and resets state on next", () => {
    const { session, player } = makeSession();
    session.answer(session.question.target);
    const previous = session.question;
    session.next();
    vi.advanceTimersByTime(10_000);
    expect(session.litPitches.size).toBe(0);
    expect(session.isAnswered).toBe(false);
    expect(session.question).not.toBe(previous);
    expect(player.played).toHaveLength(2);
  });

  describe("I arpeggio on a new key", () => {
    it("plays the cadence, the arpeggio, then the target on the first question", async () => {
      const { session, model, player } = makeSession();
      model.updateSettings({ playKeyArpeggio: true });
      await session.start();
      const { context, noteDuration } = model.settings;
      expect(player.played).toEqual([session.question.promptEvents(context, noteDuration, true)]);
    });

    it("lights each arpeggio key as it sounds and clears them when it ends", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ playKeyArpeggio: true, practiceKey: 0 });
      await session.start();
      const arpeggio = session.question.arpeggioPromptEvents(model.settings.context, model.settings.noteDuration);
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
      const prompts = [session.question];
      for (let index = 1; index < 12; index++) {
        session.next();
        prompts.push(session.question);
      }
      prompts.forEach((question, index) => {
        const isNewKey = index === 0 || question.key !== prompts[index - 1]!.key;
        expect(player.played[index]).toEqual(question.promptEvents(context, noteDuration, isNewKey));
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

    it("is off by default", async () => {
      const { session, model, player } = makeSession();
      await session.start();
      expect(player.played).toEqual([session.question.promptEvents(model.settings.context, model.settings.noteDuration)]);
    });

    it("stops lighting the arpeggio when the question is answered", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ playKeyArpeggio: true, practiceKey: 0 });
      await session.start();
      session.answer(session.question.target);
      vi.advanceTimersByTime(60_000);
      const resolution = session.question.resolutionEvents(model.settings.context, model.settings.noteDuration);
      expect([...session.litPitches]).toEqual(resolution.at(-1)!.pitches);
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
    function resolutionEnd(session: PracticeSession, model: AppModel): number {
      const events = session.question.resolutionEvents(model.settings.context, model.settings.noteDuration);
      return Math.max(...events.map((event) => event.start + event.duration));
    }

    it("goes to the next question a pause after the resolution ends", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ autoAdvance: true });
      await session.start();
      session.answer(session.question.target);
      const wait = (resolutionEnd(session, model) + autoAdvancePause) * 1000;
      vi.advanceTimersByTime(wait - 10);
      expect(session.questionNumber).toBe(1);
      vi.advanceTimersByTime(20);
      expect(session.questionNumber).toBe(2);
      expect(session.isAnswered).toBe(false);
    });

    it("stays on the answered question when off", async () => {
      const { session } = makeSession();
      await session.start();
      session.answer(session.question.target);
      vi.advanceTimersByTime(60_000);
      expect(session.questionNumber).toBe(1);
      expect(session.isAnswered).toBe(true);
    });

    it("waits for a key pressed or a replay after answering", async () => {
      const { session, model } = makeSession();
      model.updateSettings({ autoAdvance: true });
      await session.start();
      session.answer(session.question.target);
      vi.advanceTimersByTime(resolutionEnd(session, model) * 1000);
      session.answer(session.question.target + 2);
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
        session.answer(session.question.target);
        vi.advanceTimersByTime(60_000);
      }
      expect(session.isFinished).toBe(true);
      expect(session.score.answered).toBe(10);

      session.reset();
      await session.start();
      session.answer(session.question.target);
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
    expect(session.question.key).toBe(7);
    expect(session.questionCount).toBe(10);
    expect(session.questionNumber).toBe(1);
    session.next();
    expect(session.question.key).toBe(7);
    expect(session.questionNumber).toBe(2);
  });

  it("asks five questions in each key, from the first question of every session", async () => {
    for (let seed = 1n; seed < 10n; seed++) {
      const model = new AppModel(new FakeStorage(), new FakePlayer());
      model.updateSettings({ questionCount: 20 });
      const session = new PracticeSession(model, seededRandomSource(seed), systemTimers);
      for (let round = 0; round < 2; round++) {
        await session.start();
        const keys = [session.question.key];
        for (let index = 1; index < 20; index++) {
          session.next();
          keys.push(session.question.key);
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
      keys.add(session.question.key);
    }
    expect(keys.size).toBeGreaterThan(1);
  });

  it("finishes on next after the last question", async () => {
    const { session, model, player } = makeSession();
    model.updateSettings({ questionCount: 10 });
    await session.start();
    for (let number = 1; number < 10; number++) {
      session.answer(session.question.target);
      session.next();
    }
    expect(session.questionNumber).toBe(10);
    session.answer(session.question.target);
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
    session.answer(session.question.target);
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
    session.answer(session.question.target);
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
      degrees.add(session.question.degree);
    }
    expect(degrees.size).toBeGreaterThan(3);
  });

  it("asks only the notes of a custom note set", async () => {
    const { session, model } = makeSession();
    model.saveNoteSet(makeNoteSet("custom-a", "Mi, Fa, Ti", [{ degree: 4, octave: 0 }, { degree: 5, octave: 0 }, { degree: 11, octave: 0 }])!);
    await session.start();
    const degrees = new Set<number>();
    for (let index = 0; index < 30; index++) {
      degrees.add(session.question.degree);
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
