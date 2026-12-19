export class SessionScore {
  private _answered = 0;
  private _correct = 0;
  private _streak = 0;
  private _bestStreak = 0;

  get answered(): number {
    return this._answered;
  }

  get correct(): number {
    return this._correct;
  }

  get streak(): number {
    return this._streak;
  }

  get bestStreak(): number {
    return this._bestStreak;
  }

  get accuracy(): number | undefined {
    return this._answered === 0 ? undefined : this._correct / this._answered;
  }

  record(isCorrect: boolean): void {
    this._answered += 1;
    if (!isCorrect) {
      this._streak = 0;
      return;
    }
    this._correct += 1;
    this._streak += 1;
    this._bestStreak = Math.max(this._bestStreak, this._streak);
  }
}
