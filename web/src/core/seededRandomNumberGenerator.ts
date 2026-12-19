const mask64 = (1n << 64n) - 1n;

export class SeededRandomNumberGenerator {
  private state: bigint;

  constructor(seed: bigint) {
    this.state = seed & mask64;
  }

  next(): bigint {
    this.state = (this.state + 0x9e3779b97f4a7c15n) & mask64;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & mask64;
    z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & mask64;
    return z ^ (z >> 31n);
  }

  nextFloat(): number {
    return Number(this.next() >> 11n) / 2 ** 53;
  }
}
