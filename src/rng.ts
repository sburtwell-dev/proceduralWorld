// ─── Seeded Pseudo-Random Number Generator ───────────────────────────────────
// Uses a simple mulberry32 algorithm for deterministic generation.

export class SeededRNG {
  private state: number;

  constructor(seed: number) {
    this.state = seed | 0;
  }

  /** Returns a float in [0, 1) */
  next(): number {
    this.state = (this.state + 0x6D2B79F5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Returns an integer in [min, max] inclusive */
  nextInt(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Returns true with probability p */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Pick a random element from an array */
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  /** Shuffle array in place (Fisher-Yates) */
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  /** Derive a new seed from current state for sub-generation */
  deriveSeed(...components: number[]): number {
    let h = this.state;
    for (const c of components) {
      h = Math.imul(h ^ c, 0x5bd1e995);
      h ^= h >>> 15;
    }
    return h >>> 0;
  }
}

/** Create a deterministic seed from world coordinates + master seed */
export function sectionSeed(masterSeed: number, wx: number, wy: number): number {
  let h = masterSeed;
  h = Math.imul(h ^ (wx + 0x9e3779b9), 0x5bd1e995);
  h ^= h >>> 15;
  h = Math.imul(h ^ (wy + 0x9e3779b9), 0x5bd1e995);
  h ^= h >>> 15;
  return h >>> 0;
}
