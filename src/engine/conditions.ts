import { canCarryItem, hasItemInInventory } from '@/engine/inventory';
import type {
  Character,
  CombatState,
  Condition,
  DiceRollRecord,
  ItemDefinition,
} from '@/types/game';

export interface ConditionContext {
  character: Character;
  flags: Record<string, boolean>;
  combat: CombatState | null;
  lastRoll: DiceRollRecord | null;
  itemCatalog?: Record<string, ItemDefinition>;
}

export function evaluateCondition(
  condition: Condition,
  ctx: ConditionContext,
): boolean {
  switch (condition.type) {
    case 'hasItem':
      return Boolean(condition.itemId && hasItemInInventory(ctx.character, condition.itemId));
    case 'lacksItem':
      return Boolean(condition.itemId && !hasItemInInventory(ctx.character, condition.itemId));
    case 'hasDiscipline':
      return Boolean(
        condition.disciplineId && ctx.character.disciplines.includes(condition.disciplineId),
      );
    case 'lacksDiscipline':
      return Boolean(
        condition.disciplineId && !ctx.character.disciplines.includes(condition.disciplineId),
      );
    case 'minimumEndurance':
      return ctx.character.endurance.current >= (condition.value ?? 1);
    case 'minimumGold':
      return ctx.character.inventory.beltPouch.goldCrowns >= (condition.value ?? 1);
    case 'flagSet':
      return Boolean(condition.flag && ctx.flags[condition.flag] === true);
    case 'flagUnset':
      return Boolean(condition.flag && ctx.flags[condition.flag] !== true);
    case 'combatState': {
      const expected = condition.combatActive ?? true;
      const isActive = Boolean(ctx.combat && ctx.combat.status === 'active');
      return isActive === expected;
    }
    case 'adventureCompleted':
      return Boolean(
        condition.adventureId &&
          ctx.character.progression.completedAdventures.includes(condition.adventureId),
      );
    case 'rollRange':
      return (
        ctx.lastRoll !== null &&
        ctx.lastRoll.value >= (condition.min ?? 0) &&
        ctx.lastRoll.value <= (condition.max ?? 9)
      );
    case 'canCarry':
      return Boolean(
        condition.itemId &&
          canCarryItem(
            ctx.character,
            condition.itemId,
            condition.quantity ?? 1,
            ctx.itemCatalog,
          ),
      );
  }
}

export function evaluateConditions(
  conditions: Condition[] | undefined,
  ctx: ConditionContext,
): boolean {
  if (!conditions || conditions.length === 0) return true;
  return conditions.every((cond) => evaluateCondition(cond, ctx));
}
