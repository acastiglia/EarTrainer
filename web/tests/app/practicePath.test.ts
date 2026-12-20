import { describe, expect, it } from "vitest";
import { SessionHistory, fixedUtcOffset, majorKeysPath } from "../../src/core";
import type { Level } from "../../src/core";
import { PracticePath } from "../../src/app/practicePath";
import { FakeStorage, levelSessionRecord, passingSessions } from "./fakes";

const levels = majorKeysPath.levels;
const utc = fixedUtcOffset(0);

/** Records the level's passing sessions, as at the end of the last one. */
function pass(practicePath: PracticePath, level: Level, history = new SessionHistory()): Level[] {
  const sessions = passingSessions(level);
  for (const session of sessions) history.add(session);
  return practicePath.recordSession(sessions.at(-1)!, history, utc);
}

describe("PracticePath", () => {
  it("starts new learners on the path at the first level", () => {
    const practicePath = new PracticePath(new FakeStorage());
    expect(practicePath.mode).toBe("path");
    expect(practicePath.progress.passedLevelIDs).toEqual([]);
    expect(practicePath.suggestedLevel).toBe(levels[0]);
    expect(practicePath.selectedLevel).toBe(levels[0]);
  });

  it("saves the mode", () => {
    const storage = new FakeStorage();
    new PracticePath(storage).setMode("free");
    expect(new PracticePath(storage).mode).toBe("free");
  });

  it("selects and saves a chosen level", () => {
    const storage = new FakeStorage();
    new PracticePath(storage).selectLevel(levels[4].id);
    expect(new PracticePath(storage).selectedLevel).toBe(levels[4]);
  });

  it("ignores a level that isn't on the path", () => {
    const practicePath = new PracticePath(new FakeStorage());
    practicePath.selectLevel(levels[4].id);
    practicePath.selectLevel("majorKeys.99");
    expect(practicePath.selectedLevel).toBe(levels[4]);
  });

  it("follows the suggestion when the saved choice names no level", () => {
    const storage = new FakeStorage();
    storage.setItem("earTrainer.selectedLevel", JSON.stringify("majorKeys.99"));
    expect(new PracticePath(storage).selectedLevel).toBe(levels[0]);
  });

  it("passes the levels a session newly meets and saves them", () => {
    const storage = new FakeStorage();
    const practicePath = new PracticePath(storage);
    expect(pass(practicePath, levels[0])).toEqual([levels[0]]);
    expect(practicePath.progress.passedLevelIDs).toEqual([levels[0].id]);
    expect(new PracticePath(storage).progress.passedLevelIDs).toEqual([levels[0].id]);
  });

  it("passes nothing while the rule isn't met", () => {
    const practicePath = new PracticePath(new FakeStorage());
    const session = levelSessionRecord("a", levels[0], "2026-12-19T09:00:00.000Z");
    expect(practicePath.recordSession(session, new SessionHistory([session]), utc)).toEqual([]);
    expect(practicePath.progress.passedLevelIDs).toEqual([]);
  });

  it("moves the selection to the next suggestion when the suggested level is passed", () => {
    const practicePath = new PracticePath(new FakeStorage());
    pass(practicePath, levels[0]);
    expect(practicePath.selectedLevel).toBe(levels[1]);
  });

  it("moves a chosen level that is passed to the suggestion", () => {
    const storage = new FakeStorage();
    const practicePath = new PracticePath(storage);
    practicePath.selectLevel(levels[3].id);
    pass(practicePath, levels[3]);
    expect(practicePath.selectedLevel).toBe(levels[4]);
    expect(new PracticePath(storage).selectedLevel).toBe(levels[4]);
  });

  it("keeps a chosen level when another level is passed", () => {
    const practicePath = new PracticePath(new FakeStorage());
    practicePath.selectLevel(levels[3].id);
    pass(practicePath, levels[0]);
    expect(practicePath.selectedLevel).toBe(levels[3]);
  });

  it("keeps a passed level chosen for review", () => {
    const practicePath = new PracticePath(new FakeStorage());
    const history = new SessionHistory();
    pass(practicePath, levels[0], history);
    pass(practicePath, levels[1], history);
    practicePath.selectLevel(levels[0].id);
    pass(practicePath, levels[2], history);
    expect(practicePath.selectedLevel).toBe(levels[0]);
  });

  it("follows the suggestion again once the suggested level is chosen", () => {
    const practicePath = new PracticePath(new FakeStorage());
    practicePath.selectLevel(levels[3].id);
    practicePath.selectLevel(levels[0].id);
    pass(practicePath, levels[0]);
    expect(practicePath.selectedLevel).toBe(levels[1]);
  });

  it("selects the last level once every level is passed", () => {
    const storage = new FakeStorage();
    storage.setItem("earTrainer.pathProgress", JSON.stringify({ majorKeys: { passedLevelIDs: levels.map(({ id }) => id) } }));
    const practicePath = new PracticePath(storage);
    expect(practicePath.suggestedLevel).toBeUndefined();
    expect(practicePath.selectedLevel).toBe(levels.at(-1));
  });

  it("forgets the progress and the chosen level on reset, keeping the mode", () => {
    const storage = new FakeStorage();
    const practicePath = new PracticePath(storage);
    practicePath.setMode("free");
    pass(practicePath, levels[0]);
    practicePath.selectLevel(levels[5].id);
    practicePath.reset();
    const reloaded = new PracticePath(storage);
    for (const state of [practicePath, reloaded]) {
      expect(state.progress.passedLevelIDs).toEqual([]);
      expect(state.selectedLevel).toBe(levels[0]);
      expect(state.mode).toBe("free");
    }
  });
});
