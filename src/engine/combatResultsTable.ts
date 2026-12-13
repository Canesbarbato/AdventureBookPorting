export type DamageValue = number | 'K';

export interface CombatTableEntry {
  enemyDamage: DamageValue;
  playerDamage: DamageValue;
}

// Column bands in ascending Combat Ratio order:
// 0: <= -11, 1: -10..-9, 2: -8..-7, 3: -6..-5, 4: -4..-3, 5: -2..-1,
// 6: 0, 7: 1..2, 8: 3..4, 9: 5..6, 10: 7..8, 11: 9..10, 12: >= 11
export function getCombatRatioColumn(combatRatio: number): number {
  if (combatRatio <= -11) return 0;
  if (combatRatio <= -9) return 1;
  if (combatRatio <= -7) return 2;
  if (combatRatio <= -5) return 3;
  if (combatRatio <= -3) return 4;
  if (combatRatio <= -1) return 5;
  if (combatRatio === 0) return 6;
  if (combatRatio <= 2) return 7;
  if (combatRatio <= 4) return 8;
  if (combatRatio <= 6) return 9;
  if (combatRatio <= 8) return 10;
  if (combatRatio <= 10) return 11;
  return 12;
}

// Authentic Combat Results Table keyed by Random Number (0..9, where 0 is best).
// Each cell is [enemyDamage, playerDamage].
const CRT_MATRIX: Record<number, ReadonlyArray<readonly [DamageValue, DamageValue]>> = {
  1: [
    [0, 'K'], [0, 'K'], [0, 8], [0, 6], [1, 6], [2, 5], [3, 5],
    [4, 5], [5, 4], [6, 4], [7, 4], [8, 3], [9, 3],
  ],
  2: [
    [0, 'K'], [0, 8], [0, 7], [1, 6], [2, 5], [3, 5], [4, 4],
    [5, 4], [6, 3], [7, 3], [8, 3], [9, 3], [10, 2],
  ],
  3: [
    [0, 8], [0, 7], [1, 6], [2, 5], [3, 5], [4, 4], [5, 4],
    [6, 3], [7, 3], [8, 3], [9, 2], [10, 2], [11, 2],
  ],
  4: [
    [0, 8], [1, 7], [2, 6], [3, 5], [4, 4], [5, 4], [6, 3],
    [7, 3], [8, 2], [9, 2], [10, 2], [11, 2], [12, 2],
  ],
  5: [
    [1, 7], [2, 6], [3, 5], [4, 4], [5, 4], [6, 3], [7, 2],
    [8, 2], [9, 2], [10, 2], [11, 2], [12, 2], [14, 1],
  ],
  6: [
    [2, 6], [3, 6], [4, 5], [5, 4], [6, 3], [7, 2], [8, 2],
    [9, 2], [10, 2], [11, 1], [12, 1], [14, 1], [16, 1],
  ],
  7: [
    [3, 5], [4, 5], [5, 4], [6, 3], [7, 2], [8, 2], [9, 1],
    [10, 1], [11, 1], [12, 0], [14, 0], [16, 0], [18, 0],
  ],
  8: [
    [4, 4], [5, 4], [6, 3], [7, 2], [8, 1], [9, 1], [10, 0],
    [11, 0], [12, 0], [14, 0], [16, 0], [18, 0], ['K', 0],
  ],
  9: [
    [5, 3], [6, 3], [7, 2], [8, 0], [9, 0], [10, 0], [11, 0],
    [12, 0], [14, 0], [16, 0], [18, 0], ['K', 0], ['K', 0],
  ],
  0: [
    [6, 0], [7, 0], [8, 0], [9, 0], [10, 0], [11, 0], [12, 0],
    [14, 0], [16, 0], [18, 0], ['K', 0], ['K', 0], ['K', 0],
  ],
};

export function lookupCombatResultsTable(
  combatRatio: number,
  randomNumber: number,
): CombatTableEntry {
  if (!Number.isInteger(randomNumber) || randomNumber < 0 || randomNumber > 9) {
    throw new Error(`Invalid Random Number Table value: ${randomNumber}`);
  }
  const col = getCombatRatioColumn(combatRatio);
  const [enemyDamage, playerDamage] = CRT_MATRIX[randomNumber][col];
  return { enemyDamage, playerDamage };
}
