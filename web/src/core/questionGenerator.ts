import { allKeys, Key } from "./key";
import { DegreePreset, PresetNote, notesOf } from "./labels";
import { Question } from "./question";
import { RandomSource, randomElement, systemRandomSource } from "./randomSource";

export class QuestionGenerator {
  fixedKey: Key | undefined;
  private key: Key | undefined;
  private questionsInKey = 0;
  private previousNote: PresetNote | undefined;

  constructor(
    public preset: DegreePreset,
    private readonly questionsPerKey = 5,
    private readonly random: RandomSource = systemRandomSource,
  ) {}

  next(): Question {
    const key = this.currentKey();
    const previous = this.previousNote;
    const candidates = notesOf(this.preset).filter(
      (note) => !previous || note.degree !== previous.degree || note.octave !== previous.octave,
    );
    const note = randomElement(candidates, this.random);
    this.previousNote = note;
    this.questionsInKey += 1;
    return new Question(key, note.degree, undefined, note.octave);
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
