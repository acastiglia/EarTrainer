import { allKeys, Key } from "./key";
import { NoteSet } from "./noteSet";
import { ScaleDegree } from "./scaleDegree";
import { Question } from "./question";
import { RepeatedNotes, defaultRepeatedNotes, repeatedNotesWeights } from "./repeatedNotes";
import { RandomSource, randomElement, systemRandomSource } from "./randomSource";

export class QuestionGenerator {
  fixedKey: Key | undefined;
  private key: Key | undefined;
  private questionsInKey = 0;
  private previousDegree: ScaleDegree | undefined;

  constructor(
    public noteSet: NoteSet,
    private readonly questionsPerKey = 5,
    private readonly random: RandomSource = systemRandomSource,
    public repeatedNotes: RepeatedNotes = defaultRepeatedNotes,
  ) {}

  next(): Question {
    const key = this.currentKey();
    // Pick the degree first so a degree in two octaves (do in Do, Mi, Sol, Do) is asked
    // no more often than the others, then pick one of its octaves.
    const degree = this.nextDegree();
    const note = randomElement(
      this.noteSet.notes.filter((candidate) => candidate.degree === degree),
      this.random,
    );
    this.previousDegree = degree;
    this.questionsInKey += 1;
    return new Question(key, note.degree, undefined, note.octave);
  }

  /**
   * Starts afresh, as for a new session: the next question opens a full run of
   * `questionsPerKey` questions in a new random key, and may use any degree.
   */
  restart(): void {
    this.key = undefined;
    this.questionsInKey = 0;
    this.previousDegree = undefined;
  }

  /**
   * The degree just asked is weighted by `repeatedNotes` against each other degree. By default it
   * is half as likely: less likely, so a repeat doesn't feel stuck, but possible, so the next degree
   * can't be predicted from the last (with two degrees, never repeating makes the questions
   * strictly alternate).
   */
  private nextDegree(): ScaleDegree {
    const degrees = this.noteSet.degrees;
    const { repeat, other } = repeatedNotesWeights(this.repeatedNotes);
    const weights = degrees.map((degree) => (degree === this.previousDegree ? repeat : other));
    let pick = Math.floor(this.random() * weights.reduce((sum, weight) => sum + weight, 0));
    for (const [index, degree] of degrees.entries()) {
      if (pick < weights[index]) return degree;
      pick -= weights[index];
    }
    return degrees[degrees.length - 1];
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
