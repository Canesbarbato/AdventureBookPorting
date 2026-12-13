import { MAX_GOLD_CROWNS } from '@/data/book1Rules';
import { initCombatState } from '@/engine/combat';
import {
  addItemAtLocation,
  addItemToCharacter,
  clearInventoryLocations,
  cloneCharacter,
  consumeMealFromInventory,
  consumePotionFromInventory,
  removeItemAtLocation,
  removeItemFromCharacter,
} from '@/engine/inventory';
import type {
  Character,
  CombatState,
  Effect,
  InventoryLocation,
  ItemDefinition,
} from '@/types/game';

export interface EffectApplicationResult {
  character: Character;
  flags: Record<string, boolean>;
  combatOverride?: CombatState | null;
  evasionOverride?: boolean;
  adventureEnded?: boolean;
  logs: string[];
  errors: string[];
}

export interface EffectResolution {
  selectedItemId?: string;
  amountOverrides?: Record<number, number>;
}

export function applyEffect(
  effect: Effect,
  character: Character,
  flags: Record<string, boolean>,
  catalog?: Record<string, ItemDefinition>,
  resolution: { selectedItemId?: string; resolvedAmount?: number } = {},
): EffectApplicationResult {
  let nextChar = cloneCharacter(character);
  const nextFlags = { ...flags };
  const logs: string[] = [];
  const errors: string[] = [];
  let combatOverride: CombatState | null | undefined;
  let evasionOverride: boolean | undefined;
  let adventureEnded = false;

  if (effect.amount === null && effect.type !== 'addGold') {
    errors.push('Effect amount needs review before it can be applied.');
    return {
      character: nextChar,
      flags: nextFlags,
      logs,
      errors,
    };
  }

  switch (effect.type) {
    case 'addItem': {
      const itemId = effect.itemId ?? effect.target;
      const quantity =
        effect.quantity !== undefined
          ? effect.quantity
          : effect.amount !== undefined
            ? effect.amount
            : 1;
      if (!itemId) {
        errors.push('Item acquisition is missing an item ID.');
      } else if (quantity === null || !Number.isInteger(quantity) || quantity <= 0) {
        errors.push('Item quantity must be a positive whole number.');
      } else {
        const res = effect.location
          ? addItemAtLocation(
              nextChar,
              itemId,
              quantity,
              effect.location,
              catalog,
            )
          : addItemToCharacter(
          nextChar,
          itemId,
          quantity,
          catalog,
        );
        if (res.ok) {
          nextChar = res.character;
          logs.push(res.message);
        } else {
          errors.push(res.message);
        }
      }
      break;
    }
    case 'removeItem': {
      const itemId = effect.itemId ?? effect.target;
      const quantity =
        effect.quantity !== undefined
          ? effect.quantity
          : effect.amount !== undefined
            ? effect.amount
            : 1;
      if (!itemId) {
        errors.push('Item removal is missing an item ID.');
      } else if (quantity === null || !Number.isInteger(quantity) || quantity <= 0) {
        errors.push('Item quantity must be a positive whole number.');
      } else {
        const res = effect.location
          ? removeItemAtLocation(
              nextChar,
              itemId,
              quantity,
              effect.location,
              catalog,
            )
          : removeItemFromCharacter(nextChar, itemId, quantity, catalog);
        if (res.ok) {
          nextChar = res.character;
          logs.push(res.message);
        } else {
          errors.push(res.message);
        }
      }
      break;
    }
    case 'removeSelectedItem': {
      if (!effect.location) {
        errors.push('Selected item removal is missing an inventory location.');
      } else if (!resolution.selectedItemId) {
        errors.push('Select an item before applying this effect.');
      } else {
        const quantity =
          effect.quantity !== undefined
            ? effect.quantity
            : effect.amount !== undefined
              ? effect.amount
              : 1;
        if (quantity === null || !Number.isInteger(quantity) || quantity <= 0) {
          errors.push('Item quantity must be a positive whole number.');
        } else {
          const res = removeItemAtLocation(
            nextChar,
            resolution.selectedItemId,
            quantity,
            effect.location,
            catalog,
          );
          if (res.ok) {
            nextChar = res.character;
            logs.push(res.message);
          } else {
            errors.push(res.message);
          }
        }
      }
      break;
    }
    case 'clearInventory': {
      if (
        !Array.isArray(effect.locations) ||
        effect.locations.some((location) => !isInventoryLocation(location))
      ) {
        errors.push('Inventory clearing is missing its location list.');
      } else {
        const res = clearInventoryLocations(
          nextChar,
          effect.locations,
          catalog,
        );
        if (res.ok) {
          nextChar = res.character;
          logs.push(res.message);
        } else {
          errors.push(res.message);
        }
      }
      break;
    }
    case 'consumeMeal': {
      const quantity = effect.quantity === undefined ? 1 : effect.quantity;
      const healAmount = effect.quantity === undefined ? effect.amount ?? 0 : 0;
      if (effect.itemId && effect.itemId !== 'meal') {
        errors.push(`Cannot consume "${effect.itemId}" as a Meal.`);
      } else if (quantity === null || !Number.isInteger(quantity) || quantity <= 0) {
        errors.push('Meal quantity must be a positive whole number.');
      } else if (effect.quantity === undefined && effect.amount === null) {
        errors.push('Meal effect amount needs review.');
      } else {
        for (let index = 0; index < quantity; index += 1) {
          const res = consumeMealFromInventory(nextChar, {
            wilderness: effect.wilderness,
            healAmount: index === 0 ? healAmount : 0,
          });
          if (!res.ok) {
            errors.push(res.message);
            break;
          }
          nextChar = res.character;
          logs.push(res.message);
        }
      }
      break;
    }
    case 'consumePotion': {
      const itemId = effect.itemId ?? 'healing-potion';
      const quantity = effect.quantity === undefined ? 1 : effect.quantity;
      if (quantity === null || !Number.isInteger(quantity) || quantity <= 0) {
        errors.push('Potion quantity must be a positive whole number.');
        break;
      }
      for (let index = 0; index < quantity; index += 1) {
        const res = consumePotionFromInventory(nextChar, itemId, catalog);
        if (!res.ok) {
          errors.push(res.message);
          break;
        }
        nextChar = res.character;
        logs.push(res.message);
      }
      break;
    }
    case 'modifyEndurance': {
      if (effect.amount === null || effect.amount === undefined || !Number.isFinite(effect.amount)) {
        errors.push('Endurance change amount is missing or unresolved.');
        break;
      }
      const delta = effect.amount;
      const prev = nextChar.endurance.current;
      nextChar.endurance.current = Math.max(
        0,
        Math.min(nextChar.endurance.maximum, prev + delta),
      );
      const actual = nextChar.endurance.current - prev;
      if (actual > 0) {
        logs.push(
          `Restored ${actual} Endurance (${nextChar.endurance.current}/${nextChar.endurance.maximum}).`,
        );
      } else if (actual < 0) {
        logs.push(
          `Lost ${Math.abs(actual)} Endurance (${nextChar.endurance.current}/${nextChar.endurance.maximum}).`,
        );
      }
      if (nextChar.endurance.current <= 0) {
        nextChar.status = 'dead';
      }
      break;
    }
    case 'modifyMaximumEndurance': {
      if (effect.amount === null || effect.amount === undefined || !Number.isFinite(effect.amount)) {
        errors.push('Maximum Endurance change amount is missing or unresolved.');
        break;
      }
      const delta = effect.amount;
      nextChar.endurance.maximum = Math.max(1, nextChar.endurance.maximum + delta);
      nextChar.endurance.current = Math.min(
        nextChar.endurance.maximum,
        Math.max(0, nextChar.endurance.current + (delta > 0 ? delta : 0)),
      );
      logs.push(`Maximum Endurance is now ${nextChar.endurance.maximum}.`);
      break;
    }
    case 'modifyCombatSkill': {
      if (effect.amount === null || effect.amount === undefined || !Number.isFinite(effect.amount)) {
        errors.push('Combat Skill change amount is missing or unresolved.');
        break;
      }
      const delta = effect.amount;
      nextChar.combatSkill.current = Math.max(1, nextChar.combatSkill.current + delta);
      logs.push(
        `Combat Skill ${delta >= 0 ? `+${delta}` : delta} (now ${nextChar.combatSkill.current}).`,
      );
      break;
    }
    case 'addGold': {
      const amount = resolution.resolvedAmount ?? effect.amount;
      if (amount === null || amount === undefined) {
        errors.push('Gold amount needs review before this effect can be applied.');
      } else if (!Number.isInteger(amount) || amount < 0) {
        errors.push('Gold amount must be a non-negative whole number.');
      } else if (nextChar.inventory.beltPouch.goldCrowns + amount > MAX_GOLD_CROWNS) {
        errors.push(`The belt pouch cannot hold more than ${MAX_GOLD_CROWNS} Gold Crowns.`);
      } else {
        nextChar.inventory.beltPouch.goldCrowns += amount;
        logs.push(
          `Gained ${amount} Gold Crowns (${nextChar.inventory.beltPouch.goldCrowns}/${MAX_GOLD_CROWNS}).`,
        );
      }
      break;
    }
    case 'removeGold': {
      if (effect.amount === null || effect.amount === undefined) {
        errors.push('Gold amount is missing.');
      } else if (!Number.isInteger(effect.amount) || effect.amount < 0) {
        errors.push('Gold amount must be a non-negative whole number.');
      } else if (effect.amount > nextChar.inventory.beltPouch.goldCrowns) {
        errors.push('Not enough Gold Crowns in the belt pouch.');
      } else {
        nextChar.inventory.beltPouch.goldCrowns -= effect.amount;
        logs.push(`Spent ${effect.amount} Gold Crowns.`);
      }
      break;
    }
    case 'setFlag': {
      const key = effect.flag ?? effect.target;
      if (key) nextFlags[key] = true;
      break;
    }
    case 'clearFlag': {
      const key = effect.flag ?? effect.target;
      if (key) delete nextFlags[key];
      break;
    }
    case 'startCombat': {
      if (effect.enemy && effect.victoryTargetNodeId) {
        combatOverride = initCombatState(
          {
            enemy: effect.enemy,
            victoryTarget: effect.victoryTargetNodeId,
            defeatTarget: effect.defeatTargetNodeId,
            evasionAllowed: effect.evasionAllowed,
            evasionTarget: effect.evasionTargetNodeId,
          },
          nextChar,
        );
      } else {
        errors.push('Combat effect is missing its enemy or victory target.');
      }
      break;
    }
    case 'setEvasion': {
      evasionOverride = Boolean(effect.evasionAllowed);
      break;
    }
    case 'endAdventure': {
      adventureEnded = true;
      nextChar.status = 'completed';
      if (effect.reason) logs.push(effect.reason);
      break;
    }
    case 'killCharacter': {
      nextChar.endurance.current = 0;
      nextChar.status = 'dead';
      if (effect.reason) logs.push(effect.reason);
      break;
    }
    default:
      errors.push(`Unsupported effect type: ${String(effect.type)}.`);
      break;
  }

  return {
    character: nextChar,
    flags: nextFlags,
    combatOverride,
    evasionOverride,
    adventureEnded,
    logs,
    errors,
  };
}

function isInventoryLocation(value: string): value is InventoryLocation {
  return [
    'weapons',
    'head',
    'body',
    'backpack',
    'specialItems',
    'beltPouch',
  ].includes(value);
}

export function applyEffects(
  effects: Effect[] | undefined,
  character: Character,
  flags: Record<string, boolean>,
  catalog?: Record<string, ItemDefinition>,
  resolution: EffectResolution = {},
): EffectApplicationResult {
  const originalCharacter = cloneCharacter(character);
  const originalFlags = { ...flags };
  let currentChar = cloneCharacter(character);
  let currentFlags = { ...flags };
  const logs: string[] = [];
  const errors: string[] = [];
  let combatOverride: CombatState | null | undefined;
  let evasionOverride: boolean | undefined;
  let adventureEnded = false;

  if (!effects || effects.length === 0) {
    return { character: currentChar, flags: currentFlags, logs, errors };
  }

  for (const [index, effect] of effects.entries()) {
    const res = applyEffect(effect, currentChar, currentFlags, catalog, {
      selectedItemId: resolution.selectedItemId,
      resolvedAmount: resolution.amountOverrides?.[index],
    });
    if (res.errors.length > 0) {
      errors.push(...res.errors);
      return {
        character: originalCharacter,
        flags: originalFlags,
        logs: [],
        errors,
      };
    }
    currentChar = res.character;
    currentFlags = res.flags;
    logs.push(...res.logs);
    if (res.combatOverride !== undefined) combatOverride = res.combatOverride;
    if (res.evasionOverride !== undefined) evasionOverride = res.evasionOverride;
    if (res.adventureEnded) adventureEnded = true;
  }

  return {
    character: currentChar,
    flags: currentFlags,
    combatOverride,
    evasionOverride,
    adventureEnded,
    logs,
    errors,
  };
}
