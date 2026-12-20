import type { DisciplineDefinition, ItemDefinition } from '@/types/game';

export type RuleProfileId =
  | 'lone-wolf-kai'
  | 'lone-wolf-magnakai'
  | 'lone-wolf-grand-master'
  | 'lone-wolf-new-order'
  | 'grey-star'
  | 'freeway-warrior';

export type RuleProfileStatus = 'implemented' | 'planned';

export interface RuleAttributeDefinition { id: string; name: string; minimum?: number; maximum?: number; description?: string; }
export interface RuleSkillDefinition { id: string; name: string; description: string; }
export interface RuleProfileSettings {
  attributes: Record<string, { initialOffset?: number; minimum?: number; maximum?: number }>;
  disciplineSelection?: { available: number; required: number };
  skillAllocation?: { basePerSkill: number; bonusPoints: number };
  inventory: { maxWeapons?: number; maxBackpackItems?: number; maxGold?: number };
  progression: 'kai-rank' | 'carry-over' | 'profile-specific';
  startingRank?: string;
  carryOverFrom?: RuleProfileId[];
}
export interface RuleProfile {
  id: RuleProfileId;
  name: string;
  series: string;
  status: RuleProfileStatus;
  attributes: RuleAttributeDefinition[];
  skills?: RuleSkillDefinition[];
  disciplines?: DisciplineDefinition[];
  defaultItems?: Record<string, ItemDefinition>;
  settings: RuleProfileSettings;
  features: string[];
  loreCircles?: Array<{
    id: string;
    name: string;
    disciplineIds: string[];
    bonus: { combatSkill: number; endurance: number };
  }>;
}
