import { lookupCombatResultsTable } from '@/engine/combatResultsTable';
import { cloneCharacter } from '@/engine/inventory';
import type { DiceService } from '@/services/dice';
import type {
  Character,
  CombatEncounter,
  CombatRound,
  CombatState,
  EnemyDefinition,
} from '@/types/game';

export interface EffectiveCombatSkillResult {
  effectiveSkill: number;
  weaponSkillApplied: boolean;
  mindblastApplied: boolean;
}

export interface CombatResolution {
  combat: CombatState;
  character: Character;
  roundRecord: CombatRound;
}

export function computeEffectiveCombatSkill(
  character: Character,
  enemy: EnemyDefinition,
): EffectiveCombatSkillResult {
  let effectiveSkill = character.combatSkill.current;
  let weaponSkillApplied = false;
  let mindblastApplied = false;

  if (
    character.disciplines.includes('weaponskill') &&
    character.weaponSkill &&
    character.inventory.weapons.includes(character.weaponSkill.weaponId)
  ) {
    effectiveSkill += character.weaponSkill.bonus;
    weaponSkillApplied = true;
  }

  const enemyImmuneToMindblast = enemy.immunities?.includes('mindblast') ?? false;
  if (character.disciplines.includes('mindblast') && !enemyImmuneToMindblast) {
    effectiveSkill += 2;
    mindblastApplied = true;
  }

  return {
    effectiveSkill,
    weaponSkillApplied,
    mindblastApplied,
  };
}

export function initCombatState(
  encounter: CombatEncounter,
  character: Character,
): CombatState {
  const { effectiveSkill, weaponSkillApplied, mindblastApplied } =
    computeEffectiveCombatSkill(character, encounter.enemy);
  const combatRatio = effectiveSkill - encounter.enemy.combatSkill;

  return {
    enemyId: encounter.enemy.id,
    enemy: { ...encounter.enemy },
    playerEndurance: character.endurance.current,
    enemyEndurance: encounter.enemy.endurance,
    round: 0,
    evasionAllowed: Boolean(encounter.evasionAllowed && encounter.evasionTarget),
    evasionAfterRounds: Math.max(1, encounter.evasionAfterRounds ?? 1),
    evasionTargetNodeId: encounter.evasionTarget,
    victoryTargetNodeId: encounter.victoryTarget,
    defeatTargetNodeId: encounter.defeatTarget,
    status: 'active',
    history: [],
    combatRatio,
    weaponSkillApplied,
    mindblastApplied,
  };
}

export function canEvadeCombat(combat: CombatState | null): boolean {
  if (!combat || combat.status !== 'active' || !combat.evasionAllowed || !combat.evasionTargetNodeId) {
    return false;
  }
  return combat.round >= Math.max(1, combat.evasionAfterRounds ?? 1);
}

export function resolveCombatRound(
  combat: CombatState,
  character: Character,
  dice: DiceService,
): CombatResolution {
  if (combat.status !== 'active') {
    throw new Error('Cannot resolve a combat round when combat is not active.');
  }

  const nextChar = cloneCharacter(character);
  const { effectiveSkill, weaponSkillApplied, mindblastApplied } =
    computeEffectiveCombatSkill(nextChar, combat.enemy);
  const combatRatio = effectiveSkill - combat.enemy.combatSkill;

  const nextRound = combat.round + 1;
  const roll = dice.rollRandomTable(0, 9, `Combat Round ${nextRound} vs ${combat.enemy.name}`);
  const crt = lookupCombatResultsTable(combatRatio, roll.value);

  const nextEnemyEndurance =
    crt.enemyDamage === 'K'
      ? 0
      : Math.max(0, combat.enemyEndurance - crt.enemyDamage);

  const nextPlayerEndurance =
    crt.playerDamage === 'K'
      ? 0
      : Math.max(0, nextChar.endurance.current - crt.playerDamage);

  nextChar.endurance.current = nextPlayerEndurance;
  let nextStatus: CombatState['status'] = 'active';
  if (nextPlayerEndurance <= 0) {
    nextStatus = 'defeat';
    nextChar.status = 'dead';
  } else if (nextEnemyEndurance <= 0) {
    nextStatus = 'victory';
  }

  const ratioLabel = combatRatio >= 0 ? `+${combatRatio}` : `${combatRatio}`;
  const summary =
    `Round ${nextRound} (Roll ${roll.value}, Ratio ${ratioLabel}): ` +
    `${combat.enemy.name} takes ${crt.enemyDamage === 'K' ? 'fatal' : crt.enemyDamage} dmg (${nextEnemyEndurance} END), ` +
    `${nextChar.name} takes ${crt.playerDamage === 'K' ? 'fatal' : crt.playerDamage} dmg (${nextPlayerEndurance} END).`;

  const roundRecord: CombatRound = {
    round: nextRound,
    randomNumber: roll.value,
    combatRatio,
    playerDamage: crt.playerDamage,
    enemyDamage: crt.enemyDamage,
    playerEnduranceAfter: nextPlayerEndurance,
    enemyEnduranceAfter: nextEnemyEndurance,
    summary,
  };

  return {
    combat: {
      ...combat,
      round: nextRound,
      combatRatio,
      weaponSkillApplied,
      mindblastApplied,
      playerEndurance: nextPlayerEndurance,
      enemyEndurance: nextEnemyEndurance,
      status: nextStatus,
      history: [...combat.history, roundRecord],
    },
    character: nextChar,
    roundRecord,
  };
}

/**
 * Evasion follows Book 1 rules:
 * Resolve the current round first, ignore any damage dealt to the enemy,
 * apply only damage suffered by the player, check death, then leave combat.
 */
export function evadeCombatRound(
  combat: CombatState,
  character: Character,
  dice: DiceService,
): CombatResolution {
  if (!canEvadeCombat(combat)) {
    throw new Error('Evasion is not permitted right now.');
  }

  const nextChar = cloneCharacter(character);
  const { effectiveSkill, weaponSkillApplied, mindblastApplied } =
    computeEffectiveCombatSkill(nextChar, combat.enemy);
  const combatRatio = effectiveSkill - combat.enemy.combatSkill;

  const nextRound = combat.round + 1;
  const roll = dice.rollRandomTable(0, 9, `Evasion Round ${nextRound} vs ${combat.enemy.name}`);
  const crt = lookupCombatResultsTable(combatRatio, roll.value);

  const nextPlayerEndurance =
    crt.playerDamage === 'K'
      ? 0
      : Math.max(0, nextChar.endurance.current - crt.playerDamage);

  nextChar.endurance.current = nextPlayerEndurance;
  let nextStatus: CombatState['status'] = 'escaped';
  if (nextPlayerEndurance <= 0) {
    nextStatus = 'defeat';
    nextChar.status = 'dead';
  }

  const ratioLabel = combatRatio >= 0 ? `+${combatRatio}` : `${combatRatio}`;
  const summary =
    `Evasion Round ${nextRound} (Roll ${roll.value}, Ratio ${ratioLabel}): ` +
    `Enemy damage ignored; ${nextChar.name} takes ${crt.playerDamage === 'K' ? 'fatal' : crt.playerDamage} dmg (${nextPlayerEndurance} END).`;

  const roundRecord: CombatRound = {
    round: nextRound,
    randomNumber: roll.value,
    combatRatio,
    playerDamage: crt.playerDamage,
    enemyDamage: 0,
    playerEnduranceAfter: nextPlayerEndurance,
    enemyEnduranceAfter: combat.enemyEndurance,
    evaded: true,
    summary,
  };

  return {
    combat: {
      ...combat,
      round: nextRound,
      combatRatio,
      weaponSkillApplied,
      mindblastApplied,
      playerEndurance: nextPlayerEndurance,
      status: nextStatus,
      history: [...combat.history, roundRecord],
    },
    character: nextChar,
    roundRecord,
  };
}

export function applyEnemyMindblast(
  character: Character,
  damage: number,
): { character: Character; damageTaken: number; blockedByMindshield: boolean } {
  const nextChar = cloneCharacter(character);
  if (nextChar.disciplines.includes('mindshield')) {
    return {
      character: nextChar,
      damageTaken: 0,
      blockedByMindshield: true,
    };
  }
  const prev = nextChar.endurance.current;
  nextChar.endurance.current = Math.max(0, prev - Math.max(0, damage));
  if (nextChar.endurance.current <= 0) {
    nextChar.status = 'dead';
  }
  return {
    character: nextChar,
    damageTaken: prev - nextChar.endurance.current,
    blockedByMindshield: false,
  };
}
