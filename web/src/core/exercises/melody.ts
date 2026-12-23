import type { PresetNote } from "../labels";
import type { RandomSource } from "../randomSource";
import { weightedElement } from "../randomSource";
import type { ScaleDegree } from "../scaleDegree";

/**
 * How melodies move, as relative weights per move between two notes in a row. Moves count tones of the set in pitch
 * order, so with Do, Mi, Sol a "step" is a third. Starting values, to evaluate in testing.
 */
export const melodyRule = {
  /** A step to the next tone up or down. */
  step: 1,
  /** Staying on the same note. */
  repeat: 0.5,
  /** Each tone a leap skips beyond a step multiplies its weight by this: a skip of one tone 0.5, of two 0.25. */
  leapDecay: 0.5,
  /** After a leap, a move further the same way, leap or step, weighs this share, so lines tend to turn after a leap. */
  sameWayAfterLeap: 0.5,
  /** The widest interval between two notes in a row, in semitones, unless an exercise sets a narrower one. */
  maxInterval: 12,
} as const;

/** Rounds of fitting the degree factors, enough to come within a fraction of a percent. */
const fittingRounds = 60;

const semitones = ({ degree, octave }: PresetNote): number => degree + 12 * octave;

export interface MelodyModel {
  /** The tones to choose from, sorted by pitch. */
  readonly pool: readonly PresetNote[];
  /** Notes per melody, at least 1. */
  readonly length: number;
  /** The widest interval between two notes in a row, in semitones. */
  readonly maxInterval: number;
}

/**
 * A melody's state after a note: the note's position in the pool and whether the move to it was a leap, and which
 * way (-1 down, 0 no leap, 1 up). The leap is all the weights need to remember, so the states stay few.
 */
const leapStates = [-1, 0, 1] as const;
const stateOf = (position: number, leap: number): number => position * 3 + leap + 1;

/** The weight of moving `move` tones from `from` to `to` after a leap `leap` (see `leapStates`). */
function moveWeight(model: MelodyModel, from: number, to: number, leap: number): number {
  const move = to - from;
  if (Math.abs(semitones(model.pool[to]) - semitones(model.pool[from])) > model.maxInterval) return 0;
  const size = Math.abs(move);
  const base = size === 0 ? melodyRule.repeat : melodyRule.step * Math.pow(melodyRule.leapDecay, size - 1);
  return leap !== 0 && Math.sign(move) === leap ? base * melodyRule.sameWayAfterLeap : base;
}

const leapAfter = (from: number, to: number): number => (Math.abs(to - from) >= 2 ? Math.sign(to - from) : 0);

/**
 * Every melody of the model weighs its first note's start weight, times each move's `moveWeight`, times each note's
 * factor. `forward[t][state]` sums the weights of every opening of t + 1 notes that ends in `state`; `backward[t][state]`
 * the weights of every way to finish from it. Exact over every melody, in time linear in the length.
 */
function forwardWeights(model: MelodyModel, start: readonly number[], factor: readonly number[]): number[][] {
  const size = model.pool.length;
  const first = new Array<number>(size * 3).fill(0);
  for (let position = 0; position < size; position++) first[stateOf(position, 0)] = start[position] * factor[position];
  const forward = [first];
  for (let t = 1; t < model.length; t++) {
    const previous = forward[t - 1];
    const next = new Array<number>(size * 3).fill(0);
    for (let from = 0; from < size; from++) {
      for (const leap of leapStates) {
        const weight = previous[stateOf(from, leap)];
        if (weight === 0) continue;
        for (let to = 0; to < size; to++) {
          const move = moveWeight(model, from, to, leap);
          if (move > 0) next[stateOf(to, leapAfter(from, to))] += weight * move * factor[to];
        }
      }
    }
    forward.push(next);
  }
  return forward;
}

function backwardWeights(model: MelodyModel, factor: readonly number[]): number[][] {
  const size = model.pool.length;
  const backward = new Array<number[]>(model.length);
  backward[model.length - 1] = new Array<number>(size * 3).fill(1);
  for (let t = model.length - 2; t >= 0; t--) {
    const after = backward[t + 1];
    const here = new Array<number>(size * 3).fill(0);
    for (let from = 0; from < size; from++) {
      for (const leap of leapStates) {
        let sum = 0;
        for (let to = 0; to < size; to++) {
          const move = moveWeight(model, from, to, leap);
          if (move > 0) sum += move * factor[to] * after[stateOf(to, leapAfter(from, to))];
        }
        here[stateOf(from, leap)] = sum;
      }
    }
    backward[t] = here;
  }
  return backward;
}

/** The expected number of notes of each pool position per melody, over every melody by its weight; zeros if none. */
function expectedNotes(model: MelodyModel, start: readonly number[], factor: readonly number[]): number[] {
  const forward = forwardWeights(model, start, factor);
  const backward = backwardWeights(model, factor);
  const counts = new Array<number>(model.pool.length).fill(0);
  const total = forward[model.length - 1].reduce((sum, weight) => sum + weight, 0);
  if (total <= 0) return counts;
  for (let t = 0; t < model.length; t++) {
    for (let position = 0; position < model.pool.length; position++) {
      for (const leap of leapStates) counts[position] += (forward[t][stateOf(position, leap)] * backward[t][stateOf(position, leap)]) / total;
    }
  }
  return counts;
}

/**
 * A factor per pool position such that, over every melody by its weight, each degree's share of the notes is its
 * share of `targets`. How melodies move favours some degrees: do, in two octaves, is in more melodies than the others,
 * and lines pass through the middle of a set more than its ends. Each degree's factor is fitted by iterative
 * proportional fitting, each round scaling it by its target share over its current share, to the power 1 / length
 * (a degree's factor counts once per note, so the plain ratio overshoots and diverges).
 */
export function degreeFactors(model: MelodyModel, targets: ReadonlyMap<ScaleDegree, number>): number[] {
  const key = JSON.stringify([model.pool, model.length, model.maxInterval, [...targets].sort(([a], [b]) => a - b)]);
  const cached = fittedFactors.get(key);
  if (cached !== undefined) return cached;
  const factors = fitFactors(model, targets);
  if (fittedFactors.size >= fittedFactorsLimit) fittedFactors.delete(fittedFactors.keys().next().value!);
  fittedFactors.set(key, factors);
  return factors;
}

/** Fitted factors by model and targets: a lesson asks the same few, and fitting takes 60 passes over the model. */
const fittedFactors = new Map<string, number[]>();
const fittedFactorsLimit = 64;

function fitFactors(model: MelodyModel, targets: ReadonlyMap<ScaleDegree, number>): number[] {
  const degrees = [...new Set(model.pool.map(({ degree }) => degree))];
  const totalTarget = degrees.reduce<number>((sum, degree) => sum + (targets.get(degree) ?? 1), 0);
  const factors = new Map<ScaleDegree, number>(degrees.map((degree) => [degree, 1]));
  const start = model.pool.map(() => 1);
  const positionFactors = () => model.pool.map(({ degree }) => factors.get(degree)!);
  for (let round = 0; round < fittingRounds; round++) {
    const counts = expectedNotes(model, start, positionFactors());
    const shares = new Map<ScaleDegree, number>();
    model.pool.forEach(({ degree }, position) => shares.set(degree, (shares.get(degree) ?? 0) + counts[position] / model.length));
    for (const degree of degrees) {
      const share = shares.get(degree) ?? 0;
      const target = (targets.get(degree) ?? 1) / totalTarget;
      if (share > 0 && target > 0) factors.set(degree, factors.get(degree)! * Math.pow(target / share, 1 / model.length));
      if (target === 0) factors.set(degree, 0);
    }
  }
  return positionFactors();
}

/**
 * One melody by weight: each first note weighs `start[position]`, then the moves and `factor` weigh as in
 * `forwardWeights`. Draws the last note first, then each earlier one given the note after it, one random number per
 * note. Undefined when no melody has weight.
 */
export function drawMelody(
  model: MelodyModel,
  start: readonly number[],
  factor: readonly number[],
  random: RandomSource,
): PresetNote[] | undefined {
  const size = model.pool.length;
  if (size === 0) return undefined;
  const forward = forwardWeights(model, start, factor);
  const states = Array.from({ length: size * 3 }, (_, state) => state);
  const last = forward[model.length - 1];
  if (last.reduce((sum, weight) => sum + weight, 0) <= 0) return undefined;
  let state = weightedElement(states, (candidate) => last[candidate], random);
  const positions = [Math.floor(state / 3)];
  for (let t = model.length - 2; t >= 0; t--) {
    const to = Math.floor(state / 3);
    const leapTo = (state % 3) - 1;
    const weightOf = (candidate: number) => {
      const from = Math.floor(candidate / 3);
      const leap = (candidate % 3) - 1;
      return leapAfter(from, to) === leapTo ? forward[t][candidate] * moveWeight(model, from, to, leap) : 0;
    };
    state = weightedElement(states, weightOf, random);
    positions.unshift(Math.floor(state / 3));
  }
  return positions.map((position) => model.pool[position]);
}
