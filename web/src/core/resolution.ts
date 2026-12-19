import { Key, degreeOf } from "./key";
import { Pitch, transposed } from "./pitch";
import { ScaleDegree as D } from "./scaleDegree";

const paths: Record<D, readonly D[]> = {
  [D.one]: [D.one],
  [D.flatTwo]: [D.flatTwo, D.one],
  [D.two]: [D.two, D.one],
  [D.flatThree]: [D.flatThree, D.two, D.one],
  [D.three]: [D.three, D.two, D.one],
  [D.four]: [D.four, D.three, D.two, D.one],
  [D.sharpFour]: [D.sharpFour, D.five, D.six, D.seven, D.one],
  [D.five]: [D.five, D.six, D.seven, D.one],
  [D.flatSix]: [D.flatSix, D.six, D.seven, D.one],
  [D.six]: [D.six, D.seven, D.one],
  [D.flatSeven]: [D.flatSeven, D.seven, D.one],
  [D.seven]: [D.seven, D.one],
};

export function resolutionPath(degree: D): readonly D[] {
  return paths[degree];
}

export function resolutionPitches(target: Pitch, key: Key): Pitch[] {
  const start = degreeOf(key, target);
  const resolvesUp = start > 5;
  return resolutionPath(start).map((degree) => {
    const semitones = resolvesUp && degree === D.one ? 12 : degree;
    return transposed(target, semitones - start);
  });
}
