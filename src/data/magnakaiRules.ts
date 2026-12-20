import type { DisciplineDefinition, ItemDefinition } from '@/types/game';
import { BOOK1_ITEMS } from './book1Rules';

export const MAGNAKAI_RANKS: readonly string[] = [
  'Kai Master',
  'Kai Master Senior',
  'Kai Master Superior',
  'Primate',
  'Tutelary',
  'Principalin',
  'Mentora',
  'Scion-kai',
  'Archmaster',
  'Kai Grand Master',
];

export function getNextMagnakaiRank(currentRank: string): string {
  const index = MAGNAKAI_RANKS.indexOf(currentRank);
  if (index < 0) return MAGNAKAI_RANKS[2];
  return MAGNAKAI_RANKS[Math.min(index + 1, MAGNAKAI_RANKS.length - 1)];
}

export const MAGNAKAI_DISCIPLINES: DisciplineDefinition[] = [
  { id: 'magnakai-weaponmastery', name: 'Weaponmastery', description: 'Master selected weapons and gain +3 Combat Skill when using a mastered weapon.', tags: ['combat', 'weapon-bonus', 'action-chart'] },
  { id: 'magnakai-animal-control', name: 'Animal Control', description: 'Communicate with animals and fight from the saddle with advantage.', tags: ['beasts', 'story-condition'] },
  { id: 'magnakai-curing', name: 'Curing', description: 'Restore Endurance after non-combat sections and identify herbs, roots and potions.', tags: ['recovery', 'story-condition'] },
  { id: 'magnakai-invisibility', name: 'Invisibility', description: 'Blend with surroundings and mask body heat, scent and identity.', tags: ['stealth', 'story-condition'] },
  { id: 'magnakai-huntmastery', name: 'Huntmastery', description: 'Hunt for food in hostile regions and ignore extra Combat Skill loss from ambushes.', tags: ['survival', 'meal-exception', 'story-condition'] },
  { id: 'magnakai-pathsmanship', name: 'Pathsmanship', description: 'Read paths, languages, symbols and tracks, detect traps and know the direction of north.', tags: ['navigation', 'perception', 'story-condition'] },
  { id: 'magnakai-psi-surge', name: 'Psi-surge', description: 'Add +4 Combat Skill using psychic force at a cost of 2 Endurance per combat round.', tags: ['combat', 'psychic', 'endurance-cost'] },
  { id: 'magnakai-psi-screen', name: 'Psi-screen', description: 'Prevent Endurance loss from enemy Mindforce attacks and resist supernatural influence.', tags: ['defense', 'mindforce-immunity'] },
  { id: 'magnakai-nexus', name: 'Nexus', description: 'Withstand extremes of heat and cold and move objects by concentration.', tags: ['environment', 'telekinesis', 'story-condition'] },
  { id: 'magnakai-divination', name: 'Divination', description: 'Detect danger, hidden enemies and the true purpose of people or objects.', tags: ['perception', 'psychic', 'story-condition'] },
];

export const MAGNAKAI_WEAPONMASTERY_OPTIONS = [
  'sword',
  'warhammer',
  'bow',
  'quarterstaff',
  'dagger',
  'axe',
] as const;

export interface LoreCircleDefinition {
  id: string;
  name: string;
  disciplineIds: string[];
  bonus: { combatSkill: number; endurance: number };
}

export const MAGNAKAI_LORE_CIRCLES: LoreCircleDefinition[] = [
  {
    id: 'circle-of-fire',
    name: 'Circle of Fire',
    disciplineIds: ['magnakai-weaponmastery', 'magnakai-huntmastery'],
    bonus: { combatSkill: 1, endurance: 2 },
  },
  {
    id: 'circle-of-light',
    name: 'Circle of Light',
    disciplineIds: ['magnakai-animal-control', 'magnakai-curing'],
    bonus: { combatSkill: 0, endurance: 3 },
  },
  {
    id: 'circle-of-solaris',
    name: 'Circle of Solaris',
    disciplineIds: ['magnakai-invisibility', 'magnakai-huntmastery', 'magnakai-pathsmanship'],
    bonus: { combatSkill: 1, endurance: 3 },
  },
  {
    id: 'circle-of-the-spirit',
    name: 'Circle of the Spirit',
    disciplineIds: ['magnakai-psi-surge', 'magnakai-psi-screen', 'magnakai-nexus', 'magnakai-divination'],
    bonus: { combatSkill: 3, endurance: 3 },
  },
];

export const MAGNAKAI_ITEMS: Record<string, ItemDefinition> = {
  ...BOOK1_ITEMS,
  bow: {
    id: 'bow',
    name: 'Bow',
    description: 'A ranged weapon that requires a quiver and arrows.',
    category: 'weapon',
    carryingLocation: 'hand',
    illustration: { asset: 'bow.png', name: 'Bow', category: 'equipment' },
  },
  quiver: {
    id: 'quiver',
    name: 'Quiver',
    description: 'Special item containing six arrows for the Bow.',
    category: 'special',
    carryingLocation: 'special',
    illustration: { asset: 'quiver.png', name: 'Quiver', category: 'equipment' },
  },
  'padded-leather-waistcoat': {
    id: 'padded-leather-waistcoat',
    name: 'Padded Leather Waistcoat',
    description: 'Body armour that adds 2 maximum Endurance.',
    category: 'armor',
    carryingLocation: 'body',
    enduranceBonus: 2,
    effects: [{ type: 'modifyMaximumEndurance', amount: 2 }],
    illustration: { asset: 'leather-waistcoat.png', name: 'Padded Leather Waistcoat', category: 'equipment' },
  },
  rope: {
    id: 'rope',
    name: 'Rope',
    description: 'A length of rope carried in the Backpack.',
    category: 'special',
    carryingLocation: 'backpack',
    illustration: { asset: 'rope.png', name: 'Rope', category: 'equipment' },
  },
  'special-rations': {
    id: 'special-rations',
    name: 'Special Rations',
    description: 'Four Meals; each Meal uses one Backpack space.',
    category: 'meal',
    carryingLocation: 'backpack',
    consumable: true,
    illustration: { asset: 'special-rations.png', name: 'Special Rations', category: 'equipment' },
  },
};

export function getCompletedMagnakaiLoreCircles(disciplines: string[]): LoreCircleDefinition[] {
  const known = new Set(disciplines);
  return MAGNAKAI_LORE_CIRCLES.filter((circle) =>
    circle.disciplineIds.every((disciplineId) => known.has(disciplineId)),
  );
}

export function getMagnakaiLoreCircleBonuses(disciplines: string[]) {
  return getCompletedMagnakaiLoreCircles(disciplines).reduce(
    (total, circle) => ({
      combatSkill: total.combatSkill + circle.bonus.combatSkill,
      endurance: total.endurance + circle.bonus.endurance,
    }),
    { combatSkill: 0, endurance: 0 },
  );
}
