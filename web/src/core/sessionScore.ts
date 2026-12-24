export class SessionScore {
  private _answered = 0;
  private _correct = 0;
  private _credit = 0;
  private _streak = 0;
  private _bestStreak = 0;

  get answered(): number {
    return this._answered;
  }

  get correct(): number {
    return this._correct;
  }

  /** The sum of each item's share of notes answered right. */
  get credit(): number {
    return this._credit;
  }

  get streak(): number {
    return this._streak;
  }

  get bestStreak(): number {
    return this._bestStreak;
  }

  get accuracy(): number | undefined {
    return this._answered === 0 ? undefined : this._credit / this._answered;
  }

  /** `credit` is the item's share of notes answered right, from 0 to 1; only 1 counts as correct. */
  record(credit: number): void {
    this._answered += 1;
    this._credit += credit;
    if (credit < 1) {
      this._streak = 0;
      return;
    }
    this._correct += 1;
    this._streak += 1;
    this._bestStreak = Math.max(this._bestStreak, this._streak);
  }
}
