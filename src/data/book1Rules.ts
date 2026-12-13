import type {
  DisciplineDefinition,
  Inventory,
  ItemDefinition,
} from '@/types/game';

export const MAX_WEAPONS = 2;
export const MAX_BACKPACK_ITEMS = 8;
export const MAX_GOLD_CROWNS = 50;
export const REQUIRED_BOOK1_DISCIPLINES = 5;

export const KAI_RANKS: readonly string[] = [
  'Novice',
  'Intuite',
  'Doan',
  'Acolyte',
  'Initiate',
  'Aspirant',
  'Guardian',
  'Warmarn',
  'Savant',
  'Master',
];

export const BOOK1_DISCIPLINES: DisciplineDefinition[] = [
  {
    id: 'camouflage',
    name: 'Camouflage',
    description:
      'Blend into countryside or urban surroundings to pass close to enemies undetected.',
    tags: ['stealth', 'story-condition'],
  },
  {
    id: 'hunting',
    name: 'Hunting',
    description:
      'Forage for food in the wild without consuming a Meal, and stalk prey stealthily.',
    tags: ['survival', 'meal-exception', 'story-condition'],
  },
  {
    id: 'sixth-sense',
    name: 'Sixth Sense',
    description:
      'Sense imminent danger and discern the hidden nature of strangers or strange objects.',
    tags: ['perception', 'story-condition'],
  },
  {
    id: 'tracking',
    name: 'Tracking',
    description:
      'Choose the right path in the wild, locate people or objects, and read tracks.',
    tags: ['navigation', 'story-condition'],
  },
  {
    id: 'healing',
    name: 'Healing',
    description:
      'Restore +1 Endurance after each numbered non-combat section when below maximum Endurance.',
    tags: ['recovery', 'passive'],
  },
  {
    id: 'weaponskill',
    name: 'Weaponskill',
    description:
      'Gain +2 Combat Skill when carrying your mastered weapon type.',
    tags: ['combat', 'weapon-bonus'],
  },
  {
    id: 'mindshield',
    name: 'Mindshield',
    description:
      'Prevent Endurance loss when attacked by enemy Mindblast.',
    tags: ['defense', 'mindblast-immunity'],
  },
  {
    id: 'mindblast',
    name: 'Mindblast',
    description:
      'Attack enemies with psychic force, adding +2 Combat Skill unless the enemy is immune.',
    tags: ['combat', 'psychic'],
  },
  {
    id: 'animal-kinship',
    name: 'Animal Kinship',
    description:
      'Communicate with friendly animals and sense the intentions of beasts.',
    tags: ['beasts', 'story-condition'],
  },
  {
    id: 'mind-over-matter',
    name: 'Mind Over Matter',
    description:
      'Move small objects using concentration alone.',
    tags: ['telekinesis', 'story-condition'],
  },
];

export const BOOK1_ITEMS: Record<string, ItemDefinition> = {
  axe: {
    id: 'axe',
    name: 'Axe',
    description: 'Standard frontier hand-axe.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'axe.png', name: 'Axe', category: 'equipment' },
  },
  sword: {
    id: 'sword',
    name: 'Sword',
    description: 'Balanced steel blade carried in the hand.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'sword.png', name: 'Sword', category: 'equipment' },
  },
  'short-sword': {
    id: 'short-sword',
    name: 'Short Sword',
    description: 'Quick close-quarters blade carried in the hand.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'ssword.png', name: 'Short Sword', category: 'equipment' },
  },
  broadsword: {
    id: 'broadsword',
    name: 'Broadsword',
    description: 'Heavy double-edged blade carried in the hand.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'bsword.png', name: 'Broadsword', category: 'equipment' },
  },
  mace: {
    id: 'mace',
    name: 'Mace',
    description: 'Flanged iron mace carried in the hand.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'mace.png', name: 'Mace', category: 'equipment' },
  },
  quarterstaff: {
    id: 'quarterstaff',
    name: 'Quarterstaff',
    description: 'Hardwood fighting staff carried in the hand.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'qstaff.png', name: 'Quarterstaff', category: 'equipment' },
  },
  spear: {
    id: 'spear',
    name: 'Spear',
    description: 'Ash-hafted spear carried in the hand.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'spear.png', name: 'Spear', category: 'equipment' },
  },
  dagger: {
    id: 'dagger',
    name: 'Dagger',
    description: 'Light steel dagger carried in the hand.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'dagger.png', name: 'Dagger', category: 'equipment' },
  },
  warhammer: {
    id: 'warhammer',
    name: 'Warhammer',
    description: 'Heavy iron warhammer carried in the hand.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'warhammr.png', name: 'Warhammer', category: 'equipment' },
  },
  helmet: {
    id: 'helmet',
    name: 'Helmet',
    description: 'Steel helm worn on the head. Adds +2 maximum Endurance while worn.',
    category: 'armor',
    carryingLocation: 'head',
    enduranceBonus: 2,
    effects: [{ type: 'modifyMaximumEndurance', amount: 2 }],
    illustration: { asset: 'helmet.png', name: 'Helmet', category: 'equipment' },
  },
  'chainmail-waistcoat': {
    id: 'chainmail-waistcoat',
    name: 'Chainmail Waistcoat',
    description: 'Linked mail vest worn on the body. Adds +4 maximum Endurance while worn.',
    category: 'armor',
    carryingLocation: 'body',
    enduranceBonus: 4,
    effects: [{ type: 'modifyMaximumEndurance', amount: 4 }],
    illustration: { asset: 'mail.png', name: 'Chainmail Waistcoat', category: 'equipment' },
  },
  'healing-potion': {
    id: 'healing-potion',
    name: 'Healing Potion',
    description: 'Single-dose restorative draught stored in the backpack (+4 Endurance).',
    category: 'potion',
    carryingLocation: 'backpack',
    consumable: true,
    effects: [{ type: 'modifyEndurance', amount: 4 }],
    illustration: { asset: 'potion.png', name: 'Healing Potion', category: 'equipment' },
  },
  meal: {
    id: 'meal',
    name: 'Meal',
    description: 'Travel rations stored in the backpack.',
    category: 'meal',
    carryingLocation: 'backpack',
    consumable: true,
    illustration: { asset: 'food.png', name: 'Meal', category: 'equipment' },
  },
  'map-of-sommerlund': {
    id: 'map-of-sommerlund',
    name: 'Map of Sommerlund',
    description: 'Tattered regional map kept inside your tunic as a Special Item.',
    category: 'special',
    carryingLocation: 'special',
  },
  'gold-crowns': {
    id: 'gold-crowns',
    name: 'Gold Crowns',
    description: 'Currency carried in your belt pouch (maximum 50).',
    category: 'currency',
    carryingLocation: 'belt-pouch',
    illustration: { asset: 'pouch.png', name: 'Gold Crowns', category: 'equipment' },
  },
  'iron-lantern': {
    id: 'iron-lantern',
    name: 'Iron Lantern',
    description: 'Shuttered lantern for dark passages.',
    category: 'special',
    carryingLocation: 'special',
  },
  backpack: {
    id: 'backpack',
    name: 'Backpack',
    description: 'A pack used to carry equipment.',
    category: 'special',
    carryingLocation: 'backpack',
  },
  laumspur: {
    id: 'laumspur',
    name: 'Laumspur',
    description: 'A healing herb carried in the backpack.',
    category: 'special',
    carryingLocation: 'backpack',
  },
  message: {
    id: 'message',
    name: 'Message',
    description: 'A message carried as a Special Item.',
    category: 'special',
    carryingLocation: 'special',
  },
  'tomb-guardian-gems': {
    id: 'tomb-guardian-gems',
    name: 'Tomb Guardian Gems',
    description: 'Gems carried as a Special Item.',
    category: 'special',
    carryingLocation: 'special',
  },
  'crystal-star-pendant': {
    id: 'crystal-star-pendant',
    name: 'Crystal Star Pendant',
    description: 'A Brotherhood of the Crystal Star talisman carried as a Special Item.',
    category: 'special',
    carryingLocation: 'special',
  },
  tinderbox: {
    id: 'tinderbox',
    name: 'Tinderbox',
    description: 'A tinderbox carried in the backpack.',
    category: 'special',
    carryingLocation: 'backpack',
  },
  torch: {
    id: 'torch',
    name: 'Torch',
    description: 'A torch carried in the backpack.',
    category: 'special',
    carryingLocation: 'backpack',
  },
};

export const WEAPONSKILL_TABLE: Record<number, string> = {
  0: 'dagger',
  1: 'spear',
  2: 'mace',
  3: 'short-sword',
  4: 'warhammer',
  5: 'sword',
  6: 'axe',
  7: 'sword',
  8: 'quarterstaff',
  9: 'broadsword',
};

export type StartingEquipmentRollResult =
  | { roll: number; kind: 'item'; itemId: string; quantity?: number; label: string }
  | { roll: number; kind: 'meals'; amount: number; label: string }
  | { roll: number; kind: 'gold'; amount: number; label: string };

export const STARTING_EQUIPMENT_TABLE: Record<number, StartingEquipmentRollResult> = {
  1: { roll: 1, kind: 'item', itemId: 'sword', label: 'Sword (Weapon)' },
  2: { roll: 2, kind: 'item', itemId: 'helmet', label: 'Helmet (+2 Max Endurance)' },
  3: { roll: 3, kind: 'meals', amount: 2, label: 'Two Meals (Backpack)' },
  4: {
    roll: 4,
    kind: 'item',
    itemId: 'chainmail-waistcoat',
    label: 'Chainmail Waistcoat (+4 Max Endurance)',
  },
  5: { roll: 5, kind: 'item', itemId: 'mace', label: 'Mace (Weapon)' },
  6: {
    roll: 6,
    kind: 'item',
    itemId: 'healing-potion',
    label: 'Healing Potion (+4 Endurance, single dose)',
  },
  7: { roll: 7, kind: 'item', itemId: 'quarterstaff', label: 'Quarterstaff (Weapon)' },
  8: { roll: 8, kind: 'item', itemId: 'spear', label: 'Spear (Weapon)' },
  9: { roll: 9, kind: 'gold', amount: 12, label: '12 Gold Crowns (Belt Pouch)' },
  0: { roll: 0, kind: 'item', itemId: 'broadsword', label: 'Broadsword (Weapon)' },
};

export function createEmptyInventory(): Inventory {
  return {
    weapons: [],
    backpack: [],
    specialItems: [],
    worn: {},
    handCarried: [],
    meals: 0,
    beltPouch: {
      goldCrowns: 0,
    },
  };
}

export function getNextRank(currentRank: string, completedCount: number): string {
  const baseIdx = KAI_RANKS.indexOf('Initiate');
  const currentIdx = KAI_RANKS.indexOf(currentRank);
  const startIdx = currentIdx >= 0 ? currentIdx : baseIdx;
  const targetIdx = Math.min(KAI_RANKS.length - 1, Math.max(startIdx + 1, baseIdx + completedCount));
  return KAI_RANKS[targetIdx];
}
