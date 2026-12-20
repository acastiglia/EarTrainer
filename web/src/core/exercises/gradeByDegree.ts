import { degreeOf } from "../key";
import type { Pitch } from "../pitch";
import type { Item, ItemResult } from "./exerciseType";

/** Each answer is right if it has the expected note's degree, in any octave; the item is right if every answer is. */
export function gradeByDegree(item: Item, answers: readonly Pitch[]): ItemResult {
  if (answers.length !== item.expected.length) throw new Error(`Expected ${item.expected.length} answers, got ${answers.length}`);
  const notes = item.expected.map(({ degree }, index) => {
    const answered = degreeOf(item.key, answers[index]);
    return { expected: degree, answered, correct: answered === degree };
  });
  return { correct: notes.every(({ correct }) => correct), notes };
}
