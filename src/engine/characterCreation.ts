import {
  BOOK1_DISCIPLINES,
  createEmptyInventory,
  getNextRank,
  REQUIRED_BOOK1_DISCIPLINES,
  STARTING_EQUIPMENT_TABLE,
  WEAPONSKILL_TABLE,
} from '@/data/book1Rules';
import { addItemToCharacter, cloneCharacter } from '@/engine/inventory';
import { getNextMagnakaiRank, MAGNAKAI_DISCIPLINES } from '@/data/magnakaiRules';
import { getRuleProfile } from '@/rules/profiles';
import { DiceService } from '@/services/dice';
import type { Character, GameMode, ItemDefinition } from '@/types/game';

export interface CreateBook1CharacterInput {
  id?: string;
  name: string;
  gameMode: GameMode;
  disciplines: string[];
  combatSkillBase?: number;
  enduranceMax?: number;
  startingGold?: number;
  bonusEquipmentRoll?: number;
  weaponSkillWeaponId?: string;
  itemCatalog?: Record<string, ItemDefinition>;
}

export function createBook1Character(
  input: CreateBook1CharacterInput,
  dice?: DiceService,
): Character {
  const random = dice ?? new DiceService();
  const settings = getRuleProfile('lone-wolf-kai').settings;
  const combatSettings = settings.attributes.combatSkill;
  const enduranceSettings = settings.attributes.endurance;
  const knownDisciplines = new Set(BOOK1_DISCIPLINES.map((discipline) => discipline.id));
  const invalidDiscipline = input.disciplines.find(
    (disciplineId) => !knownDisciplines.has(disciplineId),
  );
  if (invalidDiscipline) {
    throw new Error(`Unknown Book 1 Kai Discipline "${invalidDiscipline}".`);
  }

  if (input.disciplines.length !== (settings.disciplineSelection?.required ?? REQUIRED_BOOK1_DISCIPLINES)) {
    throw new Error(
      `Book 1 requires selecting exactly ${REQUIRED_BOOK1_DISCIPLINES} Kai Disciplines (got ${input.disciplines.length}).`,
    );
  }

  const uniqueDisciplines = Array.from(new Set(input.disciplines));
  if (uniqueDisciplines.length !== REQUIRED_BOOK1_DISCIPLINES) {
    throw new Error('Selected Kai Disciplines must be distinct.');
  }

  if (
    input.combatSkillBase !== undefined &&
    (!Number.isInteger(input.combatSkillBase) ||
      input.combatSkillBase < (combatSettings.minimum ?? 10) ||
      input.combatSkillBase > (combatSettings.maximum ?? 19))
  ) {
    throw new Error('Book 1 Combat Skill must be between 10 and 19.');
  }
  if (
    input.enduranceMax !== undefined &&
    (!Number.isInteger(input.enduranceMax) ||
      input.enduranceMax < (enduranceSettings.minimum ?? 20) ||
      input.enduranceMax > (enduranceSettings.maximum ?? 29))
  ) {
    throw new Error('Book 1 Endurance must be between 20 and 29.');
  }
  if (
    input.startingGold !== undefined &&
    (!Number.isInteger(input.startingGold) ||
      input.startingGold < 0 ||
      input.startingGold > 9)
  ) {
    throw new Error('Starting Gold Crowns must be between 0 and 9.');
  }
  if (
    input.bonusEquipmentRoll !== undefined &&
    (!Number.isInteger(input.bonusEquipmentRoll) ||
      input.bonusEquipmentRoll < 0 ||
      input.bonusEquipmentRoll > 9)
  ) {
    throw new Error('Starting equipment roll must be between 0 and 9.');
  }

  const csRoll =
    input.combatSkillBase !== undefined
      ? input.combatSkillBase
      : (combatSettings.initialOffset ?? 10) + random.rollRandomTable(0, 9, 'Starting Combat Skill').value;

  const endRoll =
    input.enduranceMax !== undefined
      ? input.enduranceMax
      : (enduranceSettings.initialOffset ?? 20) + random.rollRandomTable(0, 9, 'Starting Endurance').value;

  const goldCrowns =
    input.startingGold !== undefined
      ? input.startingGold
      : random.rollRandomTable(0, 9, 'Starting Gold Crowns').value;

  const bonusRoll =
    input.bonusEquipmentRoll !== undefined
      ? input.bonusEquipmentRoll
      : random.rollRandomTable(0, 9, 'Starting Additional Equipment').value;

  let weaponSkill: Character['weaponSkill'];
  if (uniqueDisciplines.includes('weaponskill')) {
    const weaponRoll = random.rollRandomTable(0, 9, 'Weaponskill Mastery').value;
    const weaponId = input.weaponSkillWeaponId ?? WEAPONSKILL_TABLE[weaponRoll] ?? 'axe';
    if (!WEAPONSKILL_TABLE[weaponRoll] && !input.weaponSkillWeaponId) {
      throw new Error(`No Weaponskill result exists for roll ${weaponRoll}.`);
    }
    if (
      input.weaponSkillWeaponId &&
      !Object.values(WEAPONSKILL_TABLE).includes(input.weaponSkillWeaponId)
    ) {
      throw new Error(`Unknown Weaponskill weapon "${input.weaponSkillWeaponId}".`);
    }
    weaponSkill = { weaponId, bonus: 2 };
  }

  let character: Character = {
    id: input.id ?? `lw-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: input.name.trim() || 'Lone Wolf',
    ruleProfileId: 'lone-wolf-kai',
    gameMode: input.gameMode,
    rank: 'Initiate',
    combatSkill: {
      base: csRoll,
      current: csRoll,
    },
    endurance: {
      maximum: endRoll,
      current: endRoll,
    },
    disciplines: uniqueDisciplines,
    ...(weaponSkill ? { weaponSkill } : {}),
    inventory: createEmptyInventory(),
    progression: {
      completedAdventures: [],
      additionalDisciplinesAvailable: 0,
      unlockedRank: 'Initiate',
    },
    status: 'alive',
  };

  // Standard Book 1 Starting Kit: Axe, 1 Meal, Map of Sommerlund, Gold Crowns
  character = addItemToCharacter(character, 'axe', 1, input.itemCatalog).character;
  character = addItemToCharacter(character, 'meal', 1, input.itemCatalog).character;
  character = addItemToCharacter(
    character,
    'map-of-sommerlund',
    1,
    input.itemCatalog,
  ).character;
  character = addItemToCharacter(
    character,
    'gold-crowns',
    goldCrowns,
    input.itemCatalog,
  ).character;

  // Additional Random Item from Equipment Table (0..9)
  const bonusEntry = STARTING_EQUIPMENT_TABLE[bonusRoll];
  if (bonusEntry) {
    if (bonusEntry.kind === 'item') {
      character = addItemToCharacter(
        character,
        bonusEntry.itemId,
        bonusEntry.quantity ?? 1,
        input.itemCatalog,
      ).character;
    } else if (bonusEntry.kind === 'meals') {
      character = addItemToCharacter(
        character,
        'meal',
        bonusEntry.amount,
        input.itemCatalog,
      ).character;
    } else if (bonusEntry.kind === 'gold') {
      character = addItemToCharacter(
        character,
        'gold-crowns',
        bonusEntry.amount,
        input.itemCatalog,
      ).character;
    }
  }

  return character;
}

export function completeAdventureForCharacter(
  character: Character,
  adventureId: string,
): Character {
  const next = cloneCharacter(character);
  if (!next.progression.completedAdventures.includes(adventureId)) {
    next.progression.completedAdventures.push(adventureId);
    next.progression.additionalDisciplinesAvailable += 1;
  }
  const isMagnakai = next.ruleProfileId === 'lone-wolf-magnakai';
  const newRank = isMagnakai
    ? getNextMagnakaiRank(next.rank)
    : getNextRank(next.rank, next.progression.completedAdventures.length);
  next.rank = newRank;
  next.progression.unlockedRank = newRank;
  next.status = 'completed';
  return next;
}

export function prepareCharacterForNextAdventure(
  character: Character,
  newDisciplineId?: string,
  newWeaponSkillWeaponId?: string,
  targetProfileId?: Character['ruleProfileId'],
): Character {
  const next = cloneCharacter(character);
  next.status = 'alive';
  next.deathTimestamp = undefined;
  next.combatSkill.current = next.combatSkill.base;

  if (newDisciplineId) {
    if (next.progression.additionalDisciplinesAvailable <= 0) {
      throw new Error('No additional Kai Discipline slots available.');
    }
    if (next.disciplines.includes(newDisciplineId)) {
      throw new Error(`Discipline "${newDisciplineId}" is already learned.`);
    }
    const targetIsMagnakai = targetProfileId === 'lone-wolf-magnakai';
    const valid = targetIsMagnakai
      ? MAGNAKAI_DISCIPLINES.some((d) => d.id === newDisciplineId)
      : BOOK1_DISCIPLINES.some((d) => d.id === newDisciplineId);
    if (!valid) {
      throw new Error(`Unknown discipline "${newDisciplineId}".`);
    }
    next.disciplines.push(newDisciplineId);
    next.progression.additionalDisciplinesAvailable -= 1;

    if (newDisciplineId === 'weaponskill' && !next.weaponSkill) {
      next.weaponSkill = {
        weaponId: newWeaponSkillWeaponId ?? 'sword',
        bonus: 2,
      };
    }

    if (newDisciplineId === 'magnakai-weaponmastery' && !next.weaponMastery) {
      next.weaponMastery = {
        weaponIds: newWeaponSkillWeaponId ? [newWeaponSkillWeaponId] : [],
        bonus: 3,
      };
    }
  }

  return next;
}

export function prepareCharacterForMagnakaiAdventure(
  character: Character,
  disciplineIds: string[],
  weaponMasteryWeaponIds: string[],
): Character {
  const next = cloneCharacter(character);
  const uniqueDisciplines = Array.from(new Set(disciplineIds));
  const uniqueWeapons = Array.from(new Set(weaponMasteryWeaponIds));

  if (uniqueDisciplines.length !== 3) {
    throw new Error('Magnakai transition requires exactly three Disciplines.');
  }
  if (uniqueWeapons.length !== 3) {
    throw new Error('Magnakai Weaponmastery requires exactly three mastered weapons.');
  }
  if (uniqueDisciplines.some((id) => !MAGNAKAI_DISCIPLINES.some((discipline) => discipline.id === id))) {
    throw new Error('Unknown Magnakai Discipline selected.');
  }

  const validWeapons = new Set(['sword', 'warhammer', 'bow', 'quarterstaff', 'dagger', 'axe']);
  if (uniqueWeapons.some((id) => !validWeapons.has(id))) {
    throw new Error('Unknown Magnakai Weaponmastery weapon selected.');
  }

  next.disciplines = [
    ...next.disciplines,
    ...uniqueDisciplines.filter((id) => !next.disciplines.includes(id)),
  ];
  next.weaponMastery = { weaponIds: uniqueWeapons, bonus: 3 };
  next.ruleProfileId = 'lone-wolf-magnakai';
  next.rank = 'Kai Master Superior';
  next.status = 'alive';
  next.deathTimestamp = undefined;
  return next;
}
