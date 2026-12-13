import { describe, expect, it } from 'vitest';
import {
  applyEnemyMindblast,
  canEvadeCombat,
  computeEffectiveCombatSkill,
  evadeCombatRound,
  initCombatState,
  resolveCombatRound,
} from '@/engine/combat';
import { createOutcomeRng, DiceService } from '@/services/dice';
import type { CombatEncounter } from '@/types/game';
import { createTestCharacter } from './helpers';

function encounter(overrides: Partial<CombatEncounter> = {}): CombatEncounter {
  return {
    enemy: {
      id: 'test-enemy',
      name: 'Test Enemy',
      combatSkill: 14,
      endurance: 20,
      ...overrides.enemy,
    },
    victoryTarget: 'victory',
    ...overrides,
  };
}

describe('Combat engine', () => {
  it('applies Weaponskill and Mindblast bonuses only when applicable', () => {
    const character = createTestCharacter({
      disciplines: ['weaponskill', 'mindblast', 'healing', 'hunting', 'camouflage'],
      weaponSkillWeaponId: 'axe',
      combatSkillBase: 14,
    });

    expect(computeEffectiveCombatSkill(character, encounter().enemy)).toMatchObject({
      effectiveSkill: 18,
      weaponSkillApplied: true,
      mindblastApplied: true,
    });
    expect(
      computeEffectiveCombatSkill(character, {
        ...encounter().enemy,
        immunities: ['mindblast'],
      }),
    ).toMatchObject({ effectiveSkill: 16, mindblastApplied: false });

    const unarmed = {
      ...character,
      inventory: { ...character.inventory, weapons: [] },
    };
    expect(computeEffectiveCombatSkill(unarmed, encounter().enemy).effectiveSkill).toBe(16);
  });

  it('resolves a combat round using the random table and results table', () => {
    const character = createTestCharacter({
      disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindshield'],
      combatSkillBase: 14,
    });
    const state = initCombatState(encounter(), character);
    const dice = new DiceService({ rng: createOutcomeRng([9], 0, 9) });
    const result = resolveCombatRound(state, character, dice);

    expect(result.roundRecord.randomNumber).toBe(9);
    expect(result.roundRecord.combatRatio).toBe(0);
    expect(result.combat.round).toBe(1);
    expect(result.combat.enemyEndurance).toBe(9);
    expect(result.combat.status).toBe('active');
  });

  it('requires at least one resolved round before evasion and ignores enemy damage', () => {
    const character = createTestCharacter({
      disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindshield'],
      combatSkillBase: 14,
      enduranceMax: 24,
    });
    const state = initCombatState(
      encounter({
        evasionAllowed: true,
        evasionTarget: 'retreat',
      }),
      character,
    );
    expect(canEvadeCombat(state)).toBe(false);

    const first = resolveCombatRound(
      state,
      character,
      new DiceService({ rng: createOutcomeRng([4], 0, 9) }),
    );
    expect(canEvadeCombat(first.combat)).toBe(true);

    const escaped = evadeCombatRound(
      first.combat,
      first.character,
      new DiceService({ rng: createOutcomeRng([4], 0, 9) }),
    );
    expect(escaped.combat.status).toBe('escaped');
    expect(escaped.roundRecord.enemyDamage).toBe(0);
    expect(escaped.combat.enemyEndurance).toBe(first.combat.enemyEndurance);
    expect(escaped.character.endurance.current).toBeLessThan(
      first.character.endurance.current,
    );
  });

  it('marks a character defeated on a fatal combat result', () => {
    const character = createTestCharacter({
      disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindshield'],
      combatSkillBase: 10,
    });
    const state = initCombatState(
      encounter({ enemy: { id: 'strong', name: 'Strong Enemy', combatSkill: 30, endurance: 20 } }),
      character,
    );
    const result = resolveCombatRound(
      state,
      character,
      new DiceService({ rng: createOutcomeRng([1], 0, 9) }),
    );

    expect(result.combat.status).toBe('defeat');
    expect(result.character.endurance.current).toBe(0);
    expect(result.character.status).toBe('dead');
  });

  it('blocks enemy Mindblast damage with Mindshield', () => {
    const protectedCharacter = createTestCharacter({
      disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindshield'],
    });
    const result = applyEnemyMindblast(protectedCharacter, 6);
    expect(result.blockedByMindshield).toBe(true);
    expect(result.damageTaken).toBe(0);
    expect(result.character.endurance.current).toBe(
      protectedCharacter.endurance.current,
    );
  });
});
