import { describe, expect, it } from 'vitest';
import { createBook1Character } from '@/engine/characterCreation';
import { createOutcomeRng, DiceService } from '@/services/dice';

const disciplines = [
  'camouflage',
  'hunting',
  'sixth-sense',
  'healing',
  'mindblast',
];

describe('Book 1 character creation', () => {
  it('creates exactly five distinct, valid Kai Disciplines', () => {
    const character = createBook1Character({
      name: '  Lone Wolf  ',
      gameMode: 'standard',
      disciplines,
      combatSkillBase: 14,
      enduranceMax: 24,
      startingGold: 3,
      bonusEquipmentRoll: 1,
    });

    expect(character.name).toBe('Lone Wolf');
    expect(character.disciplines).toHaveLength(5);
    expect(new Set(character.disciplines).size).toBe(5);
    expect(() =>
      createBook1Character({
        name: 'Invalid',
        gameMode: 'standard',
        disciplines: disciplines.slice(0, 4),
      }),
    ).toThrow(/exactly 5/);
    expect(() =>
      createBook1Character({
        name: 'Invalid',
        gameMode: 'standard',
        disciplines: [...disciplines.slice(0, 4), 'not-a-discipline'],
      }),
    ).toThrow(/Unknown Book 1/);
  });

  it('creates the fixed kit, rolls starting stats and gold, and adds a random item', () => {
    const dice = new DiceService({ rng: createOutcomeRng([9, 0, 4, 6], 0, 9) });
    const character = createBook1Character(
      { name: 'Rook', gameMode: 'hard', disciplines },
      dice,
    );

    expect(character.combatSkill).toEqual({ base: 19, current: 19 });
    expect(character.endurance).toEqual({ maximum: 20, current: 20 });
    expect(character.inventory.weapons).toEqual(['axe']);
    expect(character.inventory.meals).toBe(1);
    expect(character.inventory.specialItems.map((item) => item.itemId)).toContain(
      'map-of-sommerlund',
    );
    expect(character.inventory.beltPouch.goldCrowns).toBe(4);
    expect(character.inventory.backpack).toEqual([
      { itemId: 'healing-potion', quantity: 1 },
    ]);
  });

  it('equips the randomized helmet and applies its maximum Endurance bonus', () => {
    const character = createBook1Character({
      name: 'Aster',
      gameMode: 'standard',
      disciplines,
      combatSkillBase: 10,
      enduranceMax: 20,
      startingGold: 0,
      bonusEquipmentRoll: 2,
    });

    expect(character.inventory.worn.head).toBe('helmet');
    expect(character.endurance.maximum).toBe(22);
    expect(character.endurance.current).toBe(22);
  });

  it('selects a Weaponskill weapon only when that discipline is learned', () => {
    const character = createBook1Character({
      name: 'Mara',
      gameMode: 'standard',
      disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'weaponskill'],
      combatSkillBase: 14,
      enduranceMax: 24,
      startingGold: 0,
      bonusEquipmentRoll: 1,
      weaponSkillWeaponId: 'axe',
    });

    expect(character.weaponSkill).toEqual({ weaponId: 'axe', bonus: 2 });
  });
});
