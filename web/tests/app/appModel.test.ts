import { describe, expect, it } from "vitest";
import { ScaleDegree as D, defaultPracticeSettings } from "../../src/core";
import { AppModel } from "../../src/app/appModel";
import { changeEvent } from "../../src/app/contracts";
import { FakePlayer, FakeStorage } from "./fakes";

function makeModel(storage = new FakeStorage()) {
  const model = new AppModel(storage, new FakePlayer());
  let changes = 0;
  model.addEventListener(changeEvent, () => changes++);
  return { model, storage, changes: () => changes };
}

describe("AppModel", () => {
  it("starts with default settings and empty statistics", () => {
    const { model } = makeModel();
    expect(model.settings).toEqual(defaultPracticeSettings);
    expect(model.statistics.isEmpty).toBe(true);
  });

  it("merges, saves and announces settings changes", () => {
    const { model, storage, changes } = makeModel();
    model.updateSettings({ noteDuration: 0.4 });
    expect(model.settings).toEqual({ ...defaultPracticeSettings, noteDuration: 0.4 });
    expect(changes()).toBe(1);
    expect(makeModel(storage).model.settings.noteDuration).toBe(0.4);
  });

  it("records, saves and announces answers", () => {
    const { model, storage, changes } = makeModel();
    model.record(D.one, D.two);
    expect(changes()).toBe(1);
    expect(makeModel(storage).model.statistics.recordFor(D.one).attempts).toBe(1);
  });

  it("resets statistics and saves the empty state", () => {
    const { model, storage, changes } = makeModel();
    model.record(D.one, D.one);
    model.resetStatistics();
    expect(changes()).toBe(2);
    expect(makeModel(storage).model.statistics.isEmpty).toBe(true);
  });
});
