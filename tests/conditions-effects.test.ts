import { describe, expect, it } from 'vitest';
import { evaluateConditions } from '@/engine/conditions';
import { applyEffects } from '@/engine/effects';
import { createTestCharacter, emptyInventory } from './helpers';

describe('Conditions and effects', () => {
  it('evaluates item, discipline, stat, gold, flag, and adventure conditions', () => {
    const character = createTestCharacter({
      disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindblast'],
      startingGold: 6,
    });
    const { character: withItems, flags } = applyEffects(
      [
        { type: 'addItem', target: 'iron-lantern' },
        { type: 'setFlag', flag: 'bridgeUnlocked' },
      ],
      character,
      {},
    );
    const context = {
      character: withItems,
      flags,
      combat: null,
      lastRoll: null,
    };

    expect(
      evaluateConditions(
        [
          { type: 'hasItem', itemId: 'iron-lantern' },
          { type: 'lacksItem', itemId: 'healing-potion' },
          { type: 'hasDiscipline', disciplineId: 'hunting' },
          { type: 'lacksDiscipline', disciplineId: 'weaponskill' },
          { type: 'minimumEndurance', value: 20 },
          { type: 'minimumGold', value: 6 },
          { type: 'flagSet', flag: 'bridgeUnlocked' },
          { type: 'adventureCompleted', adventureId: 'earlier-book' },
        ],
        {
          ...context,
          character: {
            ...withItems,
            progression: {
              ...withItems.progression,
              completedAdventures: ['earlier-book'],
            },
          },
        },
      ),
    ).toBe(true);
    expect(
      evaluateConditions([{ type: 'flagUnset', flag: 'closed' }], context),
    ).toBe(true);
  });

  it('applies story effects and clamps stats to valid bounds', () => {
    const character = emptyInventory(createTestCharacter());
    const result = applyEffects(
      [
        { type: 'addItem', target: 'iron-lantern' },
        { type: 'addGold', amount: 4 },
        { type: 'removeGold', amount: 1 },
        { type: 'modifyEndurance', amount: 50 },
        { type: 'modifyMaximumEndurance', amount: 2 },
        { type: 'modifyCombatSkill', amount: 1 },
        { type: 'setFlag', flag: 'gateOpen' },
      ],
      character,
      {},
    );

    expect(result.character.inventory.specialItems).toEqual([
      { itemId: 'iron-lantern', quantity: 1, equipped: false },
    ]);
    expect(result.character.inventory.beltPouch.goldCrowns).toBe(3);
    expect(result.character.endurance.current).toBe(result.character.endurance.maximum);
    expect(result.character.endurance.maximum).toBe(26);
    expect(result.character.combatSkill.current).toBe(15);
    expect(result.flags.gateOpen).toBe(true);
  });

  it('consumes meals and marks the character dead at zero Endurance', () => {
    const character = createTestCharacter();
    const result = applyEffects(
      [
        { type: 'consumeMeal' },
        { type: 'modifyEndurance', amount: -100 },
        { type: 'setFlag', flag: 'mustNotRun' },
      ],
      character,
      {},
    );

    expect(result.character.inventory.meals).toBe(character.inventory.meals - 1);
    expect(result.character.endurance.current).toBe(0);
    expect(result.character.status).toBe('dead');
    expect(result.flags.mustNotRun).toBe(true);
  });

  it('consumes a Healing Potion through the central effect executor', () => {
    const character = emptyInventory(createTestCharacter());
    character.endurance.current = 10;
    const result = applyEffects(
      [
        { type: 'addItem', itemId: 'healing-potion', quantity: 1, location: 'backpack' },
        { type: 'consumePotion', itemId: 'healing-potion', quantity: 1 },
      ],
      character,
      {},
    );

    expect(result.errors).toEqual([]);
    expect(result.character.endurance.current).toBe(14);
    expect(result.character.inventory.backpack).toEqual([]);
  });
});
