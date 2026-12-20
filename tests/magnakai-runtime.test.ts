import { describe, expect, it } from 'vitest';
import {
  applyEnemyMindblast,
  computeEffectiveCombatSkill,
  initCombatState,
  resolveCombatRound,
} from '@/engine/combat';
import { completeAdventureForCharacter } from '@/engine/characterCreation';
import { createOutcomeRng, DiceService } from '@/services/dice';
import { createTestCharacter } from './helpers';

function magnakaiCharacter() {
  const character = createTestCharacter({
    disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindshield'],
    combatSkillBase: 14,
    enduranceMax: 24,
  });
  character.ruleProfileId = 'lone-wolf-magnakai';
  character.rank = 'Kai Master Superior';
  character.disciplines = [
    'magnakai-weaponmastery',
    'magnakai-psi-surge',
    'magnakai-psi-screen',
    'magnakai-curing',
  ];
  character.weaponMastery = { weaponIds: ['axe'], bonus: 3 };
  character.inventory.weapons = ['axe'];
  return character;
}

describe('Magnakai runtime rules', () => {
  it('applies Magnakai Weaponmastery when a mastered weapon is carried', () => {
    const character = magnakaiCharacter();
    const result = computeEffectiveCombatSkill(character, {
      id: 'enemy',
      name: 'Enemy',
      combatSkill: 14,
      endurance: 10,
    });

    expect(result.effectiveSkill).toBe(17);
    expect(result.magnakaiWeaponmasteryApplied).toBe(true);
  });

  it('applies Psi-surge and spends two Endurance for the round', () => {
    const character = magnakaiCharacter();
    const combat = initCombatState(
      { enemy: { id: 'enemy', name: 'Enemy', combatSkill: 14, endurance: 20 }, victoryTarget: 'win' },
      character,
    );
    const result = resolveCombatRound(
      combat,
      character,
      new DiceService({ rng: createOutcomeRng([9], 0, 9) }),
      { usePsiSurge: true },
    );

    expect(result.roundRecord.combatRatio).toBe(7);
    expect(result.combat.psiSurgeApplied).toBe(true);
    expect(result.character.endurance.current).toBeLessThan(character.endurance.current);
  });

  it('blocks enemy Mindforce with Psi-screen', () => {
    const character = magnakaiCharacter();
    const result = applyEnemyMindblast(character, 6);

    expect(result.blockedByMindshield).toBe(true);
    expect(result.damageTaken).toBe(0);
    expect(result.character.endurance.current).toBe(character.endurance.current);
  });

  it('promotes a completed Magnakai adventure through Magnakai ranks', () => {
    const character = magnakaiCharacter();
    const completed = completeAdventureForCharacter(character, 'book-6');

    expect(completed.rank).toBe('Primate');
    expect(completed.progression.additionalDisciplinesAvailable).toBe(1);
    expect(completed.status).toBe('completed');
  });
});
