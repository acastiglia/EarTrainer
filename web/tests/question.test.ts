import { describe, expect, it } from "vitest";
import { Question, ScaleDegree, cadenceEvents, droneEvents, droneHold, noteEvent, noteEventEnd, shiftedEvent } from "../src/core";

const question = new Question(0, ScaleDegree.five);

describe("Question", () => {
  it("has a target and resolution", () => {
    expect(question.target).toBe(67);
    expect(question.resolution).toEqual([67, 69, 71, 72]);
  });

  it("accepts the target degree in any octave", () => {
    for (const midi of [55, 67, 79]) expect(question.isCorrect(midi)).toBe(true);
    expect(question.isCorrect(68)).toBe(false);
    expect(question.isCorrect(60)).toBe(false);
  });

  it("gives each question a unique id", () => {
    expect(new Question(0, ScaleDegree.one).id).not.toBe(new Question(0, ScaleDegree.one).id);
  });

  it("has a single target event for a cadence", () => {
    expect(question.targetEvents("cadence", 0.4)).toEqual([noteEvent([67], 0, 1.5 * 0.4)]);
  });

  it("uses the cadence as cadence context", () => {
    expect(question.contextEvents("cadence", 0.5)).toEqual(cadenceEvents(0, 0.5));
  });

  it("prompts with the cadence, a rest, then the target", () => {
    const events = question.promptEvents("cadence", 0.5);
    expect(events).toHaveLength(5);
    expect(events.slice(0, 4)).toEqual(question.contextEvents("cadence", 0.5));
    expect(events[4]).toEqual(noteEvent([67], 2.5, 0.75));
  });

  it("makes drone context last as long as the cadence", () => {
    expect(question.contextEvents("drone", 0.5)).toEqual(droneEvents(0, 0, 2));
  });

  it("holds the drone after the target", () => {
    expect(question.targetEvents("drone", 0.5)).toEqual([
      noteEvent([67], 0, 0.75),
      ...droneEvents(0, 0, 0.75 + droneHold),
    ]);
  });

  it("starts the drone target after two note durations", () => {
    expect(question.promptEvents("drone", 0.5)).toEqual([
      ...droneEvents(0, 0, 1.75 + droneHold),
      noteEvent([67], 1, 0.75),
    ]);
  });

  it("spaces cadence resolution notes and holds the last", () => {
    const events = question.resolutionEvents("cadence", 0.5);
    expect(events.map((event) => event.start)).toEqual([0, 0.5, 1, 1.5]);
    expect(events.map((event) => event.duration)).toEqual([0.5, 0.5, 0.5, 1]);
    expect(events.flatMap((event) => event.pitches)).toEqual(question.resolution);
  });

  it("sustains the drone until the last resolution note ends", () => {
    const events = question.resolutionEvents("drone", 0.5);
    expect(events.slice(0, 4)).toEqual(question.resolutionEvents("cadence", 0.5));
    expect(events.slice(4)).toEqual(droneEvents(0, 0, 2.5));
  });

  it("resolves the tonic with a single held note", () => {
    const events = new Question(3, ScaleDegree.one).resolutionEvents("cadence", 0.6);
    expect(events).toEqual([noteEvent([63], 0, 1.2)]);
  });

  it("plays cadence, arpeggio, cadence, then target with the arpeggio", () => {
    const events = question.promptEvents("cadence", 0.5, true);
    const cadence = cadenceEvents(0, 0.5);
    expect(events).toHaveLength(13);
    expect(events.slice(0, 4)).toEqual(cadence);
    expect(events.slice(4, 8).map((event) => event.pitches)).toEqual([[60], [64], [67], [72]]);
    expect(events[4]!.start).toBeCloseTo(2.5, 9);
    expect(events.slice(8, 12)).toEqual(cadence.map((event) => shiftedEvent(event, 5.5)));
    expect(events[12]).toEqual(noteEvent([67], 8, 0.75));
    expect(question.promptEvents("cadence", 0.5)).toHaveLength(5);
  });

  it("keeps the drone under the arpeggio, then two notes of drone before the target", () => {
    const events = question.promptEvents("drone", 0.5, true);
    const target = events.at(-1)!;
    expect(events).toHaveLength(6);
    expect(events[0]!.isSustained).toBe(true);
    expect(events[1]!.start).toBeCloseTo(1, 9);
    expect(target.start).toBeCloseTo(5, 9);
    expect(noteEventEnd(events[0]!)).toBeCloseTo(noteEventEnd(target) + droneHold, 9);
  });
});
