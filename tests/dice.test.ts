import { describe, expect, it } from 'vitest';
import { createOutcomeRng, createSequenceRng, DiceService } from '@/services/dice';

describe('DiceService', () => {
  it('rolls single dice deterministically using an injected RNG', () => {
    const dice = new DiceService({
      rng: createSequenceRng([0.0, 0.5, 0.99]),
      now: () => '2026-01-01T00:00:00.000Z',
    });

    const r1 = dice.rollDie(6, 'First roll');
    const r2 = dice.rollDie(6, 'Second roll');
    const r3 = dice.rollDie(6, 'Third roll');

    expect(r1.value).toBe(1);
    expect(r2.value).toBe(4);
    expect(r3.value).toBe(6);
    expect(dice.getLastRoll()?.value).toBe(6);
    expect(dice.getHistory()).toHaveLength(3);
  });

  it('supports 0-9 Random Number Table rolls and desired outcome injection', () => {
    const dice = new DiceService({
      rng: createOutcomeRng([0, 4, 9], 0, 9),
    });

    expect(dice.rollRandomTable(0, 9).value).toBe(0);
    expect(dice.rollRandomTable(0, 9).value).toBe(4);
    expect(dice.rollRandomTable(0, 9).value).toBe(9);
  });

  it('clears history cleanly and validates bounds', () => {
    const dice = new DiceService();
    dice.rollDie(6);
    expect(dice.getHistory()).toHaveLength(1);
    dice.clearHistory();
    expect(dice.getHistory()).toHaveLength(0);
    expect(dice.getLastRoll()).toBeNull();
    expect(() => dice.rollDie(1)).toThrow();
    expect(() => dice.rollRandomTable(5, 5)).toThrow();
  });
});
