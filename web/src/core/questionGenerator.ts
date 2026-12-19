import { allKeys, Key } from "./key";
import { DegreePreset, degreesOf } from "./labels";
import { Question } from "./question";
import { RandomSource, randomElement, systemRandomSource } from "./randomSource";
import { ScaleDegree } from "./scaleDegree";

export class QuestionGenerator {
  fixedKey: Key | undefined;
  private key: Key | undefined;
  private questionsInKey = 0;
  private previousDegree: ScaleDegree | undefined;

  constructor(
    public preset: DegreePreset,
    private readonly questionsPerKey = 5,
    private readonly random: RandomSource = systemRandomSource,
  ) {}

  next(): Question {
    const key = this.currentKey();
    const candidates = degreesOf(this.preset).filter((degree) => degree !== this.previousDegree);
    const degree = randomElement(candidates, this.random);
    this.previousDegree = degree;
    this.questionsInKey += 1;
    return new Question(key, degree);
  }

  private currentKey(): Key {
    if (this.fixedKey !== undefined) return this.fixedKey;
    if (this.key !== undefined && this.questionsInKey < this.questionsPerKey) return this.key;
    const newKey = randomElement(
      allKeys.filter((key) => key !== this.key),
      this.random,
    );
    this.key = newKey;
    this.questionsInKey = 0;
    return newKey;
  }
}
