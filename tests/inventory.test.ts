import { describe, expect, it } from 'vitest';
import { BOOK1_ITEMS } from '@/data/book1Rules';
import {
  addItemToCharacter,
  addItemAtLocation,
  consumeMealFromInventory,
  consumePotionFromInventory,
  equipSpecialOrArmor,
  removeItemAtLocation,
  removeItemFromCharacter,
  unequipItem,
} from '@/engine/inventory';
import { createTestCharacter, emptyInventory } from './helpers';

describe('Action Chart and inventory', () => {
  it('enforces the two-weapon carrying limit', () => {
    const character = emptyInventory(createTestCharacter());
    const first = addItemToCharacter(character, 'axe');
    const second = addItemToCharacter(first.character, 'sword');
    const third = addItemToCharacter(second.character, 'mace');

    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    expect(third.ok).toBe(false);
    expect(second.character.inventory.weapons).toHaveLength(2);
  });

  it('consumes Meals normally and allows Hunting to forage in wilderness', () => {
    const character = createTestCharacter();
    const meal = consumeMealFromInventory(character);
    expect(meal.ok).toBe(true);
    expect(meal.character.inventory.meals).toBe(character.inventory.meals - 1);

    const hunted = consumeMealFromInventory(meal.character, { wilderness: true });
    expect(hunted.ok).toBe(true);
    expect(hunted.character.inventory.meals).toBe(meal.character.inventory.meals);

    const noHunting = emptyInventory(
      createTestCharacter({
        disciplines: ['camouflage', 'sixth-sense', 'tracking', 'healing', 'mindshield'],
      }),
    );
    expect(consumeMealFromInventory(noHunting, { wilderness: true }).ok).toBe(false);
  });

  it('uses a Healing Potion once and caps the Endurance restoration', () => {
    const character = emptyInventory(createTestCharacter());
    const acquired = addItemToCharacter(character, 'healing-potion');
    acquired.character.endurance.current = acquired.character.endurance.maximum - 2;
    const used = consumePotionFromInventory(acquired.character);
    const reused = consumePotionFromInventory(used.character);

    expect(used.character.endurance.current).toBe(acquired.character.endurance.maximum);
    expect(used.character.inventory.backpack).toHaveLength(0);
    expect(reused.ok).toBe(false);
  });

  it('equips and unequips armor with maximum Endurance adjustments', () => {
    const character = emptyInventory(createTestCharacter());
    const acquired = addItemToCharacter(character, 'chainmail-waistcoat');
    expect(acquired.character.inventory.worn.body).toBe('chainmail-waistcoat');
    expect(acquired.character.endurance.maximum).toBe(character.endurance.maximum + 4);

    const removed = unequipItem(acquired.character, 'chainmail-waistcoat');
    expect(removed.character.inventory.worn.body).toBeUndefined();
    expect(removed.character.endurance.maximum).toBe(character.endurance.maximum);
    expect(equipSpecialOrArmor(removed.character, 'chainmail-waistcoat').ok).toBe(true);
  });

  it('rejects attempts to remove items not carried or quantities not owned', () => {
    const character = emptyInventory(createTestCharacter());
    expect(removeItemFromCharacter(character, 'axe').ok).toBe(false);
    expect(addItemToCharacter(character, 'meal', 0).ok).toBe(false);
  });

  it('removes an item from the requested inventory location only', () => {
    const character = emptyInventory(createTestCharacter());
    character.inventory.backpack = [{ itemId: 'healing-potion', quantity: 1 }];
    character.inventory.specialItems = [
      { itemId: 'healing-potion', quantity: 1 },
    ];

    const result = removeItemAtLocation(
      character,
      'healing-potion',
      1,
      'specialItems',
    );

    expect(result.ok).toBe(true);
    expect(result.character.inventory.backpack).toEqual([
      { itemId: 'healing-potion', quantity: 1 },
    ]);
    expect(result.character.inventory.specialItems).toEqual([]);
  });

  it('uses the parser-compatible carrying locations for Book 1 items', () => {
    const character = emptyInventory(createTestCharacter());
    const cases = [
      ['axe', 'weapons'],
      ['helmet', 'head'],
      ['chainmail-waistcoat', 'body'],
      ['gold-crowns', 'beltPouch'],
      ['meal', 'backpack'],
      ['healing-potion', 'backpack'],
      ['torch', 'backpack'],
      ['tinderbox', 'backpack'],
      ['crystal-star-pendant', 'specialItems'],
      ['message', 'specialItems'],
      ['map-of-sommerlund', 'specialItems'],
      ['tomb-guardian-gems', 'specialItems'],
    ] as const;

    for (const [itemId, location] of cases) {
      expect(BOOK1_ITEMS[itemId]).toBeDefined();
      const result = addItemAtLocation(
        character,
        itemId,
        1,
        location,
        BOOK1_ITEMS,
      );
      expect(result.ok, `${itemId} should be accepted in ${location}`).toBe(true);
    }

    expect(BOOK1_ITEMS['crystal-star-pendant']).toMatchObject({
      category: 'special',
      carryingLocation: 'special',
    });
  });
});
