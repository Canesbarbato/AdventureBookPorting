import type { DiceRollRecord } from '@/types/game';

export type RandomGenerator = () => number;

export interface DiceServiceOptions {
  rng?: RandomGenerator;
  maxHistory?: number;
  now?: () => string;
}

/**
 * Deterministic-capable dice and random-number-table service.
 * Accepts an injectable RNG for reproducible unit testing.
 */
export class DiceService {
  private rng: RandomGenerator;
  private readonly maxHistory: number;
  private readonly now: () => string;
  private history: DiceRollRecord[] = [];
  private sequence = 0;

  constructor(options: DiceServiceOptions = {}) {
    this.rng = options.rng ?? Math.random;
    this.maxHistory = options.maxHistory ?? 50;
    this.now = options.now ?? (() => new Date().toISOString());
  }

  setRng(rng: RandomGenerator): void {
    this.rng = rng;
  }

  rollDie(sides = 6, context?: string): DiceRollRecord {
    if (!Number.isInteger(sides) || sides < 2) {
      throw new Error(`Invalid die sides: ${sides}`);
    }
    const raw = this.clampUnit(this.rng());
    const value = Math.floor(raw * sides) + 1;
    return this.record({
      id: `roll-${++this.sequence}`,
      type: 'die',
      sides,
      min: 1,
      max: sides,
      value,
      context,
      timestamp: this.now(),
    });
  }

  rollRandomTable(min = 0, max = 9, context?: string): DiceRollRecord {
    if (!Number.isInteger(min) || !Number.isInteger(max) || max <= min) {
      throw new Error(`Invalid random table bounds: [${min}, ${max}]`);
    }
    const span = max - min + 1;
    const raw = this.clampUnit(this.rng());
    const value = Math.floor(raw * span) + min;
    return this.record({
      id: `roll-${++this.sequence}`,
      type: 'table',
      min,
      max,
      value,
      context,
      timestamp: this.now(),
    });
  }

  getHistory(): readonly DiceRollRecord[] {
    return this.history;
  }

  getLastRoll(): DiceRollRecord | null {
    return this.history.length > 0 ? this.history[0] : null;
  }

  clearHistory(): void {
    this.history = [];
  }

  private clampUnit(n: number): number {
    if (Number.isNaN(n) || n < 0) return 0;
    if (n >= 1) return 0.999999999;
    return n;
  }

  private record(entry: DiceRollRecord): DiceRollRecord {
    this.history = [entry, ...this.history].slice(0, this.maxHistory);
    return entry;
  }
}

/**
 * Helper for tests: creates an RNG cycling through normalized [0, 1) values
 * or exact desired integer outcomes for a given range.
 */
export function createSequenceRng(normalizedValues: number[]): RandomGenerator {
  if (normalizedValues.length === 0) {
    throw new Error('Sequence RNG requires at least one value');
  }
  let index = 0;
  return () => {
    const value = normalizedValues[index % normalizedValues.length];
    index += 1;
    return value;
  };
}

/**
 * Helper for tests: converts desired integer outcomes in [min, max] into
 * normalized RNG values for DiceService.
 */
export function createOutcomeRng(
  outcomes: number[],
  min = 0,
  max = 9,
): RandomGenerator {
  const span = max - min + 1;
  const normalized = outcomes.map((val) => {
    const clamped = Math.max(min, Math.min(max, val));
    return (clamped - min + 0.5) / span;
  });
  return createSequenceRng(normalized);
}
