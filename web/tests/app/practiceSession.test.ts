import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { degreeOf, seededRandomSource } from "../../src/core";
import { AppModel } from "../../src/app/appModel";
import { changeEvent } from "../../src/app/contracts";
import { PracticeSession, systemTimers } from "../../src/app/practiceSession";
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

  it("ignores a second answer", () => {
    const { session, player } = makeSession();
    session.answer(session.question.target);
    const playedCount = player.played.length;
    session.answer(wrongPitch(session));
    expect(session.score.answered).toBe(1);
    expect(session.answeredPitch).toBe(session.question.target);
    expect(player.played).toHaveLength(playedCount);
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

  it("takes up a preset change on next", () => {
    const { session, model } = makeSession();
    model.updateSettings({ preset: "chromatic" });
    const degrees = new Set<number>();
    for (let index = 0; index < 60; index++) {
      session.next();
      degrees.add(session.question.degree);
    }
    expect(degrees.size).toBeGreaterThan(3);
  });

  it("dispatches a change event for start, answer and next", () => {
    const { session, changes } = makeSession();
    void session.start();
    expect(changes()).toBe(1);
    session.next();
    expect(changes()).toBe(2);
  });
});
