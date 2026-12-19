import { ScaleDegree, isScaleDegree } from "./scaleDegree";

export interface DegreeRecord {
  attempts: number;
  correct: number;
  confusions: Map<ScaleDegree, number>;
}

export interface Confusion {
  expected: ScaleDegree;
  answered: ScaleDegree;
  count: number;
}

/** Plain-object form for storage; degree keys are the decimal degree values. */
export interface StatisticsJSON {
  records: Record<string, { attempts: number; correct: number; confusions: Record<string, number> }>;
}

export function recordAccuracy(record: DegreeRecord): number | undefined {
  return record.attempts === 0 ? undefined : record.correct / record.attempts;
}

function emptyRecord(): DegreeRecord {
  return { attempts: 0, correct: 0, confusions: new Map() };
}

function parseDegree(key: string): ScaleDegree {
  const degree = Number(key);
  if (!isScaleDegree(degree)) throw new Error(`Invalid scale degree: ${key}`);
  return degree;
}

function parseCount(value: unknown): number {
  if (!Number.isInteger(value) || (value as number) < 0) throw new Error(`Invalid count: ${value}`);
  return value as number;
}

export class Statistics {
  private records = new Map<ScaleDegree, DegreeRecord>();

  get isEmpty(): boolean {
    return this.records.size === 0;
  }

  record(expected: ScaleDegree, answered: ScaleDegree): void {
    const record = this.records.get(expected) ?? emptyRecord();
    record.attempts += 1;
    if (expected === answered) {
      record.correct += 1;
    } else {
      record.confusions.set(answered, (record.confusions.get(answered) ?? 0) + 1);
    }
    this.records.set(expected, record);
  }

  recordFor(degree: ScaleDegree): DegreeRecord {
    const record = this.records.get(degree);
    return record ? { ...record, confusions: new Map(record.confusions) } : emptyRecord();
  }

  mostCommonConfusions(limit: number): Confusion[] {
    const all: Confusion[] = [];
    for (const [expected, record] of this.records) {
      for (const [answered, count] of record.confusions) all.push({ expected, answered, count });
    }
    all.sort((a, b) => b.count - a.count || a.expected - b.expected || a.answered - b.answered);
    return all.slice(0, Math.max(0, limit));
  }

  reset(): void {
    this.records = new Map();
  }

  toJSON(): StatisticsJSON {
    const records: StatisticsJSON["records"] = {};
    for (const [degree, record] of this.records) {
      records[degree] = {
        attempts: record.attempts,
        correct: record.correct,
        confusions: Object.fromEntries(record.confusions),
      };
    }
    return { records };
  }

  static fromJSON(json: StatisticsJSON): Statistics {
    const statistics = new Statistics();
    for (const [key, stored] of Object.entries(json.records)) {
      const confusions = new Map<ScaleDegree, number>();
      for (const [answered, count] of Object.entries(stored.confusions)) {
        confusions.set(parseDegree(answered), parseCount(count));
      }
      statistics.records.set(parseDegree(key), {
        attempts: parseCount(stored.attempts),
        correct: parseCount(stored.correct),
        confusions,
      });
    }
    return statistics;
  }
}
