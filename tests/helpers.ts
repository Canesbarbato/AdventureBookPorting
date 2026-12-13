import { createEmptyInventory } from '@/data/book1Rules';
import { createBook1Character } from '@/engine/characterCreation';
import type { Character, GameMode } from '@/types/game';

const DEFAULT_DISCIPLINES = [
  'camouflage',
  'hunting',
  'sixth-sense',
  'healing',
  'mindblast',
];

export interface TestCharacterOptions {
  id?: string;
  name?: string;
  gameMode?: GameMode;
  combatSkillBase?: number;
  enduranceMax?: number;
  startingGold?: number;
  bonusEquipmentRoll?: number;
  disciplines?: string[];
  weaponSkillWeaponId?: string;
}

export function createTestCharacter(
  options: TestCharacterOptions = {},
): Character {
  return createBook1Character({
    id: options.id ?? 'test-hero',
    name: options.name ?? 'Kael',
    gameMode: options.gameMode ?? 'standard',
    disciplines: options.disciplines ?? DEFAULT_DISCIPLINES,
    combatSkillBase: options.combatSkillBase ?? 14,
    enduranceMax: options.enduranceMax ?? 24,
    startingGold: options.startingGold ?? 5,
    bonusEquipmentRoll: options.bonusEquipmentRoll ?? 1,
    weaponSkillWeaponId: options.weaponSkillWeaponId,
  });
}

export function emptyInventory(character: Character): Character {
  return { ...character, inventory: createEmptyInventory() };
}
