/**
 * Core domain types for the Lone Wolf-faithful solo gamebook engine.
 * Sourcebook references (sourceReference) are strictly internal and must never
 * be displayed in player-facing UI.
 */

import type { RuleProfileId } from '@/rules/types';

export type GameMode = 'standard' | 'hard';

export type CharacterStatus = 'alive' | 'dead' | 'completed';

export type ItemCategory = 'weapon' | 'armor' | 'meal' | 'potion' | 'special' | 'currency';

export type CarryingLocation =
  | 'hand'
  | 'head'
  | 'body'
  | 'backpack'
  | 'special'
  | 'belt-pouch';

export type InventoryLocation =
  | 'weapons'
  | 'head'
  | 'body'
  | 'backpack'
  | 'specialItems'
  | 'beltPouch';

export interface IllustrationMetadata {
  asset: string;
  name: string;
  category: string;
  contentName?: string;
  alt?: string;
}

export interface SourceReference {
  bookId?: string;
  section?: string;
  file?: string;
  notes?: string;
}

export interface Condition {
  type:
    | 'hasItem'
    | 'lacksItem'
    | 'hasDiscipline'
    | 'lacksDiscipline'
    | 'minimumEndurance'
    | 'minimumGold'
    | 'flagSet'
    | 'flagUnset'
    | 'combatState'
    | 'adventureCompleted'
    | 'rollRange'
    | 'canCarry';
  itemId?: string;
  quantity?: number;
  disciplineId?: string;
  stat?: string;
  value?: number;
  min?: number;
  max?: number;
  flag?: string;
  adventureId?: string;
  combatActive?: boolean;
}

export interface Effect {
  type:
    | 'addItem'
    | 'removeItem'
    | 'removeSelectedItem'
    | 'clearInventory'
    | 'consumeMeal'
    | 'consumePotion'
    | 'modifyEndurance'
    | 'modifyMaximumEndurance'
    | 'modifyCombatSkill'
    | 'addGold'
    | 'removeGold'
    | 'setFlag'
    | 'clearFlag'
    | 'startCombat'
    | 'setEvasion'
    | 'endAdventure'
    | 'killCharacter';
  target?: string;
  itemId?: string;
  amount?: number | null;
  quantity?: number | null;
  location?: InventoryLocation;
  locations?: InventoryLocation[];
  flag?: string;
  wilderness?: boolean;
  evasionAllowed?: boolean;
  enemy?: EnemyDefinition;
  victoryTargetNodeId?: string;
  defeatTargetNodeId?: string;
  evasionTargetNodeId?: string;
  reason?: string;
  reviewRequired?: boolean;
  sourceText?: string;
  actionChart?: boolean;
}

export interface InteractionOption {
  id: string;
  label: string;
  conditions?: Condition[];
  effects: Effect[];
  disabledHint?: string;
}

export interface Interaction {
  id: string;
  type: 'itemChoice' | 'itemSelection';
  prompt: string;
  selectionMode: 'single' | 'multiple';
  options?: InteractionOption[];
  source?: InventoryLocation;
  effects?: Effect[];
  reviewRequired?: boolean;
  cancelAllowed?: boolean;
  sourceText?: string;
}

export interface ItemDefinition {
  id: string;
  name: string;
  description?: string;
  category: ItemCategory;
  carryingLocation: CarryingLocation;
  effects?: Effect[];
  enduranceBonus?: number;
  consumable?: boolean;
  illustration?: IllustrationMetadata;
}

export interface InventoryEntry {
  itemId: string;
  quantity: number;
  equipped?: boolean;
}

export interface Inventory {
  weapons: string[];
  backpack: InventoryEntry[];
  specialItems: InventoryEntry[];
  worn: {
    head?: string;
    body?: string;
  };
  handCarried: string[];
  meals: number;
  beltPouch: {
    goldCrowns: number;
  };
}

export interface DisciplineDefinition {
  id: string;
  name: string;
  description: string;
  effects?: Effect[];
  tags?: string[];
}

export interface Progression {
  completedAdventures: string[];
  additionalDisciplinesAvailable: number;
  unlockedRank?: string;
  completedLoreCircles?: string[];
}

export interface Character {
  id: string;
  name: string;
  ruleProfileId?: RuleProfileId;
  gameMode: GameMode;
  rank: string;
  combatSkill: {
    base: number;
    current: number;
  };
  endurance: {
    maximum: number;
    current: number;
  };
  disciplines: string[];
  weaponSkill?: {
    weaponId: string;
    bonus: number;
  };
  weaponMastery?: {
    weaponIds: string[];
    bonus: number;
  };
  inventory: Inventory;
  progression: Progression;
  status: CharacterStatus;
  deathTimestamp?: string;
}

export interface EnemyDefinition {
  id: string;
  name: string;
  combatSkill: number;
  endurance: number;
  immunities?: string[];
  description?: string;
}

export interface CombatRound {
  round: number;
  randomNumber: number;
  combatRatio: number;
  playerDamage: number | 'K';
  enemyDamage: number | 'K';
  playerEnduranceAfter: number;
  enemyEnduranceAfter: number;
  evaded?: boolean;
  summary: string;
}

export interface CombatState {
  enemyId: string;
  enemy: EnemyDefinition;
  remainingEnemies?: EnemyDefinition[];
  playerEndurance: number;
  enemyEndurance: number;
  round: number;
  evasionAllowed: boolean;
  evasionAfterRounds?: number;
  evasionTargetNodeId?: string;
  victoryTargetNodeId: string;
  defeatTargetNodeId?: string;
  status: 'active' | 'victory' | 'defeat' | 'escaped';
  history: CombatRound[];
  combatRatio: number;
  weaponSkillApplied: boolean;
  mindblastApplied: boolean;
  magnakaiWeaponmasteryApplied?: boolean;
  psiSurgeApplied?: boolean;
}

export interface Choice {
  id: string;
  label: string;
  target: string;
  conditions?: Condition[];
  effects?: Effect[];
  disabledHint?: string;
}

export interface DiceCheckOutcome {
  min: number;
  max: number;
  label: string;
  target: string;
  effects?: Effect[];
}

export interface ResolvedDiceCheck {
  prompt: string;
  roll: DiceRollRecord;
  outcomeLabel?: string;
  outcomeMin?: number;
  outcomeMax?: number;
  targetNodeId?: string;
  fromNodeId: string;
}

export interface DiceCheck {
  prompt: string;
  rollType: 'die' | 'table';
  outcomes: DiceCheckOutcome[];
}

export interface NumberedPuzzleOutcome {
  target: string;
  label: string;
  correct?: boolean;
}

export interface NumberedPuzzle {
  prompt: string;
  inputType: 'sectionNumber' | 'text';
  retryAllowed: boolean;
  correctTarget?: string;
  invalidTarget?: string;
  outcomes?: NumberedPuzzleOutcome[];
  sourceText?: string;
}

export interface CombatEncounter {
  enemy: EnemyDefinition;
  /** Subsequent opponents, fought in source order after the first enemy. */
  subsequentEnemies?: EnemyDefinition[];
  /** Source instructions that require special handling across combat rounds or sections. */
  specialRules?: string[];
  groupSize?: number;
  victoryTarget: string;
  defeatTarget?: string;
  evasionAllowed?: boolean;
  evasionAfterRounds?: number;
  evasionTarget?: string;
}

export interface StoryNode {
  id: string;
  title: string;
  text: string[];
  illustrations?: IllustrationMetadata[];
  choices: Choice[];
  effects?: Effect[];
  itemEvents?: Record<string, unknown>[];
  interactions?: Interaction[];
  reviewFlags?: unknown[];
  automaticEffects?: Effect[];
  combat?: CombatEncounter;
  diceCheck?: DiceCheck;
  numberedPuzzle?: NumberedPuzzle;
  terminal?: boolean;
  ending?: 'victory' | 'death';
  mindblastAttackDamage?: number;
  sourceReference?: string;
}

export interface Adventure {
  id: string;
  title: string;
  /** Version of the interchange schema, independent from the adventure content version. */
  schemaVersion?: 1;
  ruleProfileId?: RuleProfileId;
  series?: string;
  bookNumber?: number;
  subtitle?: string;
  author?: string;
  version: string;
  summary: string;
  estimatedMinutes?: number;
  startingNode: string;
  items?: Record<string, ItemDefinition>;
  disciplines?: DisciplineDefinition[];
  nodes: Record<string, StoryNode>;
  sourceFormat?: string;
}

export interface AdventureSummary {
  id: string;
  title: string;
  subtitle?: string;
  summary: string;
  nodeCount: number;
  estimatedMinutes?: number;
}

export type DiceRollType = 'die' | 'table';

export interface DiceRollRecord {
  id: string;
  type: DiceRollType;
  sides?: number;
  min: number;
  max: number;
  value: number;
  context?: string;
  timestamp: string;
}

export interface GameSave {
  slotId: string;
  slotName: string;
  adventureId: string;
  adventureTitle: string;
  currentNodeId: string;
  character: Character;
  flags: Record<string, boolean>;
  combat: CombatState | null;
  lastRoll: DiceRollRecord | null;
  lastResolvedCheck?: ResolvedDiceCheck | null;
  history: string[];
  activeInteraction?: Interaction | null;
  pendingInteractions?: Interaction[];
  lastInteractionMessage?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EngineState {
  adventure: Adventure;
  currentNodeId: string;
  character: Character;
  flags: Record<string, boolean>;
  combat: CombatState | null;
  lastRoll: DiceRollRecord | null;
  lastResolvedCheck?: ResolvedDiceCheck | null;
  history: string[];
  eventLog: string[];
  activeInteraction: Interaction | null;
  pendingInteractions: Interaction[];
  lastInteractionMessage: string | null;
}
