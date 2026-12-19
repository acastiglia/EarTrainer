import type { NoteEvent } from "../../src/core";
import type { Player } from "../../src/app/contracts";

export class FakeStorage implements Storage {
  items = new Map<string, string>();
  failWrites = false;

  get length(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }

  getItem(key: string): string | null {
    return this.items.get(key) ?? null;
  }

  key(index: number): string | null {
    return [...this.items.keys()][index] ?? null;
  }

  removeItem(key: string): void {
    this.items.delete(key);
  }

  setItem(key: string, value: string): void {
    if (this.failWrites) throw new Error("quota exceeded");
    this.items.set(key, value);
  }
}

export class FakePlayer implements Player {
  played: (readonly NoteEvent[])[] = [];
  unlocked = false;

  async unlock(): Promise<void> {
    this.unlocked = true;
  }

  play(events: readonly NoteEvent[]): void {
    this.played.push(events);
  }

  stop(): void {}
}
