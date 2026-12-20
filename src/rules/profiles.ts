import { BOOK1_DISCIPLINES, BOOK1_ITEMS } from '@/data/book1Rules';
import { MAGNAKAI_DISCIPLINES, MAGNAKAI_ITEMS, MAGNAKAI_LORE_CIRCLES } from '@/data/magnakaiRules';
import type { RuleProfile, RuleProfileId } from './types';

const combatAttributes = [
  { id: 'combatSkill', name: 'Combat Skill', minimum: 0 },
  { id: 'endurance', name: 'Endurance', minimum: 0 },
];
const kaiSettings = {
  attributes: {
    combatSkill: { initialOffset: 10, minimum: 10, maximum: 19 },
    endurance: { initialOffset: 20, minimum: 20, maximum: 29 },
  },
  disciplineSelection: { available: 10, required: 5 },
  inventory: { maxWeapons: 2, maxBackpackItems: 8, maxGold: 50 },
  progression: 'kai-rank' as const,
};
const plannedCombatSettings = {
  attributes: {
    combatSkill: { initialOffset: 10, minimum: 0 },
    endurance: { initialOffset: 20, minimum: 0 },
  },
  inventory: {},
  progression: 'carry-over' as const,
};
const magnakaiSettings = {
  attributes: {
    combatSkill: { initialOffset: 10, minimum: 10, maximum: 19 },
    endurance: { initialOffset: 20, minimum: 20, maximum: 29 },
  },
  disciplineSelection: { available: 10, required: 3 },
  inventory: { maxWeapons: 2, maxBackpackItems: 8, maxGold: 50 },
  progression: 'carry-over' as const,
  startingRank: 'Kai Master Superior',
  carryOverFrom: ['lone-wolf-kai'] as RuleProfileId[],
};
const freewaySkills = [
  ['driving', 'Driving', 'Control of powered vehicles.'],
  ['shooting', 'Shooting', 'Use of pistols, machine pistols, shotguns and rifles.'],
  ['field-craft', 'Field Craft', 'Outdoor survival and practical wilderness knowledge.'],
  ['stealth', 'Stealth', 'Fitness, reflexes and dexterity used to avoid detection.'],
  ['perception', 'Perception', 'Intelligence, education and mental alertness.'],
] as const;
const planned = (id: RuleProfileId, name: string, series: string, features: string[], attributes = combatAttributes): RuleProfile => ({ id, name, series, status: 'planned', attributes, settings: plannedCombatSettings, features });

export const RULE_PROFILES: Record<RuleProfileId, RuleProfile> = {
  'lone-wolf-kai': {
    id: 'lone-wolf-kai', name: 'Lone Wolf — Kai', series: 'lone-wolf', status: 'implemented',
    attributes: combatAttributes, disciplines: BOOK1_DISCIPLINES, defaultItems: BOOK1_ITEMS, settings: kaiSettings,
    features: ['kai-disciplines', 'weaponskill', 'mindblast', 'mindshield', 'gold-crowns', 'backpack'],
  },
  'lone-wolf-magnakai': {
    id: 'lone-wolf-magnakai', name: 'Lone Wolf — Magnakai', series: 'lone-wolf', status: 'implemented',
    attributes: combatAttributes, disciplines: MAGNAKAI_DISCIPLINES, defaultItems: MAGNAKAI_ITEMS,
    settings: magnakaiSettings, loreCircles: MAGNAKAI_LORE_CIRCLES,
    features: ['magnakai-disciplines', 'lore-circles', 'carry-over-character', 'weaponmastery', 'psi-surge', 'psi-screen', 'backpack', 'gold-crowns'],
  },
  'lone-wolf-grand-master': planned('lone-wolf-grand-master', 'Lone Wolf — Grand Master', 'lone-wolf', ['grand-master-disciplines', 'carry-over-character', 'backpack']),
  'lone-wolf-new-order': planned('lone-wolf-new-order', 'Lone Wolf — New Order', 'lone-wolf', ['new-order-disciplines', 'carry-over-character', 'backpack']),
  'grey-star': planned('grey-star', 'World of Lone Wolf — Grey Star', 'grey-star', ['wizard-powers', 'carry-over-character']),
  'freeway-warrior': {
    id: 'freeway-warrior', name: 'Freeway Warrior', series: 'freeway-warrior', status: 'planned',
    attributes: [{ id: 'closeCombatSkill', name: 'Close Combat Skill', minimum: 0 }, { id: 'endurance', name: 'Endurance', minimum: 0 }],
    skills: freewaySkills.map(([id, name, description]) => ({ id, name, description })),
    settings: { ...plannedCombatSettings, skillAllocation: { basePerSkill: 3, bonusPoints: 4 }, inventory: { maxWeapons: 2, maxBackpackItems: 10 } },
    features: ['survival-skills', 'firearms', 'ammunition', 'medi-kit', 'water-canteen', 'stealth-backpack-penalty', 'carry-over-character'],
  },
};

export function getRuleProfile(id: RuleProfileId | string | undefined): RuleProfile {
  const profile = id ? RULE_PROFILES[id as RuleProfileId] : undefined;
  if (!profile) throw new Error(`Unknown rule profile "${id}".`);
  return profile;
}

export function ruleProfileForBook(series: string | undefined, bookNumber?: number): RuleProfileId {
  if (series === 'grey-star') return 'grey-star';
  if (series === 'freeway-warrior') return 'freeway-warrior';
  if (series === 'lone-wolf') {
    if ((bookNumber ?? 1) <= 5) return 'lone-wolf-kai';
    if ((bookNumber ?? 0) <= 12) return 'lone-wolf-magnakai';
    if ((bookNumber ?? 0) <= 20) return 'lone-wolf-grand-master';
    return 'lone-wolf-new-order';
  }
  return 'lone-wolf-kai';
}
