import {
  BOOK1_ITEMS,
  MAX_BACKPACK_ITEMS,
  MAX_GOLD_CROWNS,
  MAX_WEAPONS,
} from '@/data/book1Rules';
import type {
  Character,
  Inventory,
  InventoryEntry,
  InventoryLocation,
  ItemDefinition,
} from '@/types/game';

export interface InventoryMutationResult {
  ok: boolean;
  character: Character;
  message: string;
}

export function cloneCharacter(char: Character): Character {
  return {
    ...char,
    combatSkill: { ...char.combatSkill },
    endurance: { ...char.endurance },
    disciplines: [...char.disciplines],
    weaponSkill: char.weaponSkill ? { ...char.weaponSkill } : undefined,
    inventory: {
      weapons: [...char.inventory.weapons],
      backpack: char.inventory.backpack.map((e) => ({ ...e })),
      specialItems: char.inventory.specialItems.map((e) => ({ ...e })),
      worn: { ...char.inventory.worn },
      handCarried: [...char.inventory.handCarried],
      meals: char.inventory.meals,
      beltPouch: { ...char.inventory.beltPouch },
    },
    progression: {
      completedAdventures: [...char.progression.completedAdventures],
      additionalDisciplinesAvailable: char.progression.additionalDisciplinesAvailable,
      unlockedRank: char.progression.unlockedRank,
    },
  };
}

export function resolveItemDef(
  itemId: string,
  catalog?: Record<string, ItemDefinition>,
): ItemDefinition {
  const fromCatalog = catalog?.[itemId] ?? BOOK1_ITEMS[itemId];
  if (fromCatalog) return fromCatalog;

  return {
    id: itemId,
    name: itemId
      .split('-')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' '),
    category: 'special',
    carryingLocation: 'special',
  };
}

export function getBackpackArticleCount(inventory: Inventory): number {
  const backpackCount = inventory.backpack.reduce((sum, entry) => sum + entry.quantity, 0);
  return backpackCount + inventory.meals;
}

export function hasItemInInventory(character: Character, itemId: string): boolean {
  const inv = character.inventory;
  if (itemId === 'gold-crowns') return inv.beltPouch.goldCrowns > 0;
  if (itemId === 'meal') return inv.meals > 0;
  if (inv.weapons.includes(itemId)) return true;
  if (inv.handCarried.includes(itemId)) return true;
  if (inv.worn.head === itemId || inv.worn.body === itemId) return true;
  if (inv.backpack.some((e) => e.itemId === itemId && e.quantity > 0)) return true;
  if (inv.specialItems.some((e) => e.itemId === itemId && e.quantity > 0)) return true;
  return false;
}

export function listInventoryAtLocation(
  character: Character,
  location: InventoryLocation,
): InventoryEntry[] {
  const inventory = character.inventory;
  switch (location) {
    case 'weapons': {
      const quantities = new Map<string, number>();
      for (const itemId of inventory.weapons) {
        quantities.set(itemId, (quantities.get(itemId) ?? 0) + 1);
      }
      return Array.from(quantities, ([itemId, quantity]) => ({ itemId, quantity }));
    }
    case 'head':
      return inventory.worn.head ? [{ itemId: inventory.worn.head, quantity: 1 }] : [];
    case 'body':
      return inventory.worn.body ? [{ itemId: inventory.worn.body, quantity: 1 }] : [];
    case 'backpack':
      return [
        ...inventory.backpack.map((entry) => ({ ...entry })),
        ...(inventory.meals > 0 ? [{ itemId: 'meal', quantity: inventory.meals }] : []),
      ];
    case 'specialItems':
      return inventory.specialItems.map((entry) => ({ ...entry }));
    case 'beltPouch':
      return inventory.beltPouch.goldCrowns > 0
        ? [{ itemId: 'gold-crowns', quantity: inventory.beltPouch.goldCrowns }]
        : [];
  }
}

export function canCarryItem(
  character: Character,
  itemId: string,
  quantity = 1,
  catalog?: Record<string, ItemDefinition>,
): boolean {
  if (!Number.isInteger(quantity) || quantity <= 0) return false;
  const definition = resolveItemDef(itemId, catalog);

  if (definition.category === 'weapon') {
    return character.inventory.weapons.length + quantity <= MAX_WEAPONS;
  }
  if (definition.category === 'currency' || itemId === 'gold-crowns') {
    return character.inventory.beltPouch.goldCrowns + quantity <= MAX_GOLD_CROWNS;
  }
  if (
    definition.carryingLocation === 'backpack' ||
    definition.category === 'meal' ||
    definition.category === 'potion'
  ) {
    return getBackpackArticleCount(character.inventory) + quantity <= MAX_BACKPACK_ITEMS;
  }
  return true;
}

export function addItemAtLocation(
  character: Character,
  itemId: string,
  quantity: number,
  location: InventoryLocation,
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  const definition = resolveItemDef(itemId, catalog);
  const compatible =
    (location === 'weapons' && definition.category === 'weapon') ||
    (location === 'head' && definition.carryingLocation === 'head') ||
    (location === 'body' && definition.carryingLocation === 'body') ||
    (location === 'backpack' && definition.carryingLocation === 'backpack') ||
    (location === 'specialItems' && definition.carryingLocation === 'special') ||
    (location === 'beltPouch' &&
      (definition.category === 'currency' || itemId === 'gold-crowns'));

  if (!compatible) {
    return {
      ok: false,
      character,
      message: `${definition.name} cannot be carried in ${location}.`,
    };
  }
  if (!canCarryItem(character, itemId, quantity, catalog)) {
    return {
      ok: false,
      character,
      message:
        location === 'weapons'
          ? `Cannot carry more than ${MAX_WEAPONS} weapons.`
          : location === 'backpack'
            ? `Backpack full (${MAX_BACKPACK_ITEMS} articles max including Meals).`
            : `The belt pouch cannot hold more than ${MAX_GOLD_CROWNS} Gold Crowns.`,
    };
  }

  return addItemToCharacter(character, itemId, quantity, catalog);
}

export function removeItemAtLocation(
  character: Character,
  itemId: string,
  quantity: number,
  location: InventoryLocation,
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, character, message: 'Item quantity must be a positive integer.' };
  }
  const entries = listInventoryAtLocation(character, location);
  const entry = entries.find((candidate) => candidate.itemId === itemId);
  if (!entry || entry.quantity < quantity) {
    return {
      ok: false,
      character,
      message: `Not enough ${resolveItemDef(itemId, catalog).name} in ${location}.`,
    };
  }

  if (location === 'beltPouch') {
    const next = cloneCharacter(character);
    next.inventory.beltPouch.goldCrowns -= quantity;
    return {
      ok: true,
      character: next,
      message: `Removed ${quantity} Gold Crown(s) from belt pouch.`,
    };
  }
  if (location === 'specialItems' || location === 'head' || location === 'body') {
    const next = cloneCharacter(character);
    const specialIndex = next.inventory.specialItems.findIndex(
      (candidate) => candidate.itemId === itemId,
    );
    if (specialIndex === -1) {
      return {
        ok: false,
        character,
        message: `${resolveItemDef(itemId, catalog).name} not found in ${location}.`,
      };
    }
    if (next.inventory.specialItems[specialIndex].quantity < quantity) {
      return {
        ok: false,
        character,
        message: `Not enough ${resolveItemDef(itemId, catalog).name} in ${location}.`,
      };
    }
    if (next.inventory.worn.head === itemId || next.inventory.worn.body === itemId) {
      const unequipped = unequipItem(next, itemId, catalog);
      if (!unequipped.ok) return unequipped;
      Object.assign(next, unequipped.character);
    }
    next.inventory.specialItems[specialIndex].quantity -= quantity;
    if (next.inventory.specialItems[specialIndex].quantity <= 0) {
      next.inventory.specialItems.splice(specialIndex, 1);
    }
    return {
      ok: true,
      character: next,
      message: `Removed ${quantity} ${resolveItemDef(itemId, catalog).name} from ${location}.`,
    };
  }
  return removeItemFromCharacter(character, itemId, quantity, catalog);
}

export function clearInventoryLocations(
  character: Character,
  locations: InventoryLocation[],
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  const next = cloneCharacter(character);
  const clear = new Set(locations);

  for (const location of ['head', 'body'] as const) {
    if (clear.has(location)) {
      const itemId = next.inventory.worn[location];
      if (itemId) {
        const result = removeItemAtLocation(next, itemId, 1, location, catalog);
        if (!result.ok) return result;
        Object.assign(next, result.character);
      }
    }
  }

  if (clear.has('weapons')) {
    next.inventory.weapons = [];
    next.inventory.handCarried = [];
  }
  if (clear.has('backpack')) {
    next.inventory.backpack = [];
    next.inventory.meals = 0;
  }
  if (clear.has('specialItems')) {
    next.inventory.specialItems = next.inventory.specialItems.filter(
      (entry) =>
        entry.itemId === next.inventory.worn.head ||
        entry.itemId === next.inventory.worn.body,
    );
  }
  if (clear.has('beltPouch')) {
    next.inventory.beltPouch.goldCrowns = 0;
  }

  return {
    ok: true,
    character: next,
    message: `Cleared inventory locations: ${locations.join(', ')}.`,
  };
}

export function addItemToCharacter(
  character: Character,
  itemId: string,
  quantity = 1,
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, character, message: 'Item quantity must be a positive integer.' };
  }

  const next = cloneCharacter(character);
  const def = resolveItemDef(itemId, catalog);

  if (def.category === 'currency' || itemId === 'gold-crowns') {
    const prev = next.inventory.beltPouch.goldCrowns;
    next.inventory.beltPouch.goldCrowns = Math.min(MAX_GOLD_CROWNS, prev + quantity);
    const added = next.inventory.beltPouch.goldCrowns - prev;
    return {
      ok: true,
      character: next,
      message: `Added ${added} Gold Crown(s) to belt pouch (${next.inventory.beltPouch.goldCrowns}/${MAX_GOLD_CROWNS}).`,
    };
  }

  if (def.category === 'meal' || itemId === 'meal') {
    const space = MAX_BACKPACK_ITEMS - getBackpackArticleCount(next.inventory);
    if (space < quantity) {
      return {
        ok: false,
        character,
        message: `Backpack full (${MAX_BACKPACK_ITEMS} articles max including Meals).`,
      };
    }
    next.inventory.meals += quantity;
    return {
      ok: true,
      character: next,
      message: `Added ${quantity} Meal(s) to backpack.`,
    };
  }

  if (def.category === 'weapon') {
    const totalAfter = next.inventory.weapons.length + quantity;
    if (totalAfter > MAX_WEAPONS) {
      return {
        ok: false,
        character,
        message: `Cannot carry more than ${MAX_WEAPONS} weapons.`,
      };
    }
    for (let i = 0; i < quantity; i += 1) {
      next.inventory.weapons.push(def.id);
      if (!next.inventory.handCarried.includes(def.id)) {
        next.inventory.handCarried.push(def.id);
      }
    }
    return {
      ok: true,
      character: next,
      message: `Added weapon: ${def.name}.`,
    };
  }

  if (def.carryingLocation === 'backpack') {
    const space = MAX_BACKPACK_ITEMS - getBackpackArticleCount(next.inventory);
    if (space < quantity) {
      return {
        ok: false,
        character,
        message: `Backpack full (${MAX_BACKPACK_ITEMS} articles max).`,
      };
    }
    const existing = next.inventory.backpack.find((e) => e.itemId === def.id);
    if (existing) {
      existing.quantity += quantity;
    } else {
      next.inventory.backpack.push({ itemId: def.id, quantity });
    }
    return {
      ok: true,
      character: next,
      message: `Stored ${def.name} in backpack.`,
    };
  }

  // Special items and worn armor (head / body)
  const existingSpecial = next.inventory.specialItems.find((e) => e.itemId === def.id);
  if (existingSpecial) {
    existingSpecial.quantity += quantity;
  } else {
    next.inventory.specialItems.push({ itemId: def.id, quantity, equipped: false });
  }

  if (def.carryingLocation === 'head' && !next.inventory.worn.head) {
    return equipSpecialOrArmor(next, def.id, catalog);
  }
  if (def.carryingLocation === 'body' && !next.inventory.worn.body) {
    return equipSpecialOrArmor(next, def.id, catalog);
  }

  return {
    ok: true,
    character: next,
    message: `Acquired Special Item: ${def.name}.`,
  };
}

export function equipSpecialOrArmor(
  character: Character,
  itemId: string,
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  const next = cloneCharacter(character);
  const def = resolveItemDef(itemId, catalog);

  if (def.category === 'weapon') {
    if (!next.inventory.weapons.includes(itemId)) {
      return { ok: false, character, message: `You do not carry ${def.name}.` };
    }
    if (!next.inventory.handCarried.includes(itemId)) {
      next.inventory.handCarried.push(itemId);
    }
    return { ok: true, character: next, message: `Readied ${def.name} in hand.` };
  }

  const specialEntry = next.inventory.specialItems.find((e) => e.itemId === itemId);
  if (!specialEntry) {
    return { ok: false, character, message: `You do not possess ${def.name}.` };
  }

  if (def.carryingLocation === 'head') {
    if (next.inventory.worn.head === itemId) {
      return { ok: true, character: next, message: `${def.name} is already worn.` };
    }
    if (next.inventory.worn.head) {
      const prevRes = unequipItem(next, next.inventory.worn.head, catalog);
      Object.assign(next, prevRes.character);
    }
    next.inventory.worn.head = itemId;
    specialEntry.equipped = true;
    applyArmorBonus(next, def.enduranceBonus ?? 0);
    return {
      ok: true,
      character: next,
      message: `Equipped ${def.name} on head${def.enduranceBonus ? ` (+${def.enduranceBonus} Max END)` : ''}.`,
    };
  }

  if (def.carryingLocation === 'body') {
    if (next.inventory.worn.body === itemId) {
      return { ok: true, character: next, message: `${def.name} is already worn.` };
    }
    if (next.inventory.worn.body) {
      const prevRes = unequipItem(next, next.inventory.worn.body, catalog);
      Object.assign(next, prevRes.character);
    }
    next.inventory.worn.body = itemId;
    specialEntry.equipped = true;
    applyArmorBonus(next, def.enduranceBonus ?? 0);
    return {
      ok: true,
      character: next,
      message: `Equipped ${def.name} on body${def.enduranceBonus ? ` (+${def.enduranceBonus} Max END)` : ''}.`,
    };
  }

  return { ok: false, character, message: `${def.name} cannot be equipped.` };
}

export function unequipItem(
  character: Character,
  itemId: string,
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  const next = cloneCharacter(character);
  const def = resolveItemDef(itemId, catalog);

  if (def.category === 'weapon') {
    next.inventory.handCarried = next.inventory.handCarried.filter((id) => id !== itemId);
    return { ok: true, character: next, message: `Sheathed ${def.name}.` };
  }

  const specialEntry = next.inventory.specialItems.find((e) => e.itemId === itemId);
  if (next.inventory.worn.head === itemId) {
    next.inventory.worn.head = undefined;
    if (specialEntry) specialEntry.equipped = false;
    applyArmorBonus(next, -(def.enduranceBonus ?? 0));
    return { ok: true, character: next, message: `Removed ${def.name}.` };
  }

  if (next.inventory.worn.body === itemId) {
    next.inventory.worn.body = undefined;
    if (specialEntry) specialEntry.equipped = false;
    applyArmorBonus(next, -(def.enduranceBonus ?? 0));
    return { ok: true, character: next, message: `Removed ${def.name}.` };
  }

  return { ok: false, character, message: `${def.name} is not currently equipped.` };
}

export function removeItemFromCharacter(
  character: Character,
  itemId: string,
  quantity = 1,
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return { ok: false, character, message: 'Item quantity must be a positive integer.' };
  }

  const next = cloneCharacter(character);
  const def = resolveItemDef(itemId, catalog);

  if (def.category === 'meal' || itemId === 'meal') {
    if (next.inventory.meals < quantity) {
      return { ok: false, character, message: 'Not enough Meals to remove.' };
    }
    next.inventory.meals -= quantity;
    return { ok: true, character: next, message: `Removed ${quantity} Meal(s).` };
  }

  if (def.category === 'weapon') {
    const carriedCount = next.inventory.weapons.filter((id) => id === itemId).length;
    if (carriedCount < quantity) {
      return { ok: false, character, message: `You do not carry enough ${def.name}.` };
    }
    let remaining = quantity;
    while (remaining > 0) {
      const idx = next.inventory.weapons.indexOf(itemId);
      if (idx === -1) break;
      next.inventory.weapons.splice(idx, 1);
      remaining -= 1;
    }
    if (!next.inventory.weapons.includes(itemId)) {
      next.inventory.handCarried = next.inventory.handCarried.filter((id) => id !== itemId);
    }
    return { ok: true, character: next, message: `Removed ${def.name}.` };
  }

  const bpIdx = next.inventory.backpack.findIndex((e) => e.itemId === itemId);
  if (bpIdx !== -1) {
    if (next.inventory.backpack[bpIdx].quantity < quantity) {
      return { ok: false, character, message: `You do not carry enough ${def.name}.` };
    }
    next.inventory.backpack[bpIdx].quantity -= quantity;
    if (next.inventory.backpack[bpIdx].quantity <= 0) {
      next.inventory.backpack.splice(bpIdx, 1);
    }
    return { ok: true, character: next, message: `Removed ${def.name} from backpack.` };
  }

  const spIdx = next.inventory.specialItems.findIndex((e) => e.itemId === itemId);
  if (spIdx !== -1) {
    if (next.inventory.specialItems[spIdx].quantity < quantity) {
      return { ok: false, character, message: `You do not carry enough ${def.name}.` };
    }
    if (next.inventory.worn.head === itemId || next.inventory.worn.body === itemId) {
      const unequipped = unequipItem(next, itemId, catalog);
      Object.assign(next, unequipped.character);
    }
    next.inventory.specialItems[spIdx].quantity -= quantity;
    if (next.inventory.specialItems[spIdx].quantity <= 0) {
      next.inventory.specialItems.splice(spIdx, 1);
    }
    return { ok: true, character: next, message: `Removed Special Item: ${def.name}.` };
  }

  return { ok: false, character, message: `${def.name} not found in inventory.` };
}

export function transferBackpackToSpecial(
  character: Character,
  itemId: string,
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  const next = cloneCharacter(character);
  const idx = next.inventory.backpack.findIndex((e) => e.itemId === itemId);
  if (idx === -1) {
    return { ok: false, character, message: 'Item not found in backpack.' };
  }
  const entry = next.inventory.backpack[idx];
  next.inventory.backpack.splice(idx, 1);
  const existingSpecial = next.inventory.specialItems.find((e) => e.itemId === itemId);
  if (existingSpecial) {
    existingSpecial.quantity += entry.quantity;
  } else {
    next.inventory.specialItems.push({ ...entry });
  }
  const def = resolveItemDef(itemId, catalog);
  return { ok: true, character: next, message: `Transferred ${def.name} to Special Items.` };
}

export function consumeMealFromInventory(
  character: Character,
  options: { wilderness?: boolean; healAmount?: number } = {},
): InventoryMutationResult {
  const next = cloneCharacter(character);
  const heal = options.healAmount ?? 0;

  if (options.wilderness && next.disciplines.includes('hunting')) {
    if (heal > 0) {
      next.endurance.current = Math.min(next.endurance.maximum, next.endurance.current + heal);
    }
    return {
      ok: true,
      character: next,
      message: 'Hunting discipline satisfied your hunger without consuming a Meal.',
    };
  }

  if (next.inventory.meals <= 0) {
    return {
      ok: false,
      character,
      message: 'No Meals remaining in backpack.',
    };
  }

  next.inventory.meals -= 1;
  if (heal > 0) {
    next.endurance.current = Math.min(next.endurance.maximum, next.endurance.current + heal);
  }
  return {
    ok: true,
    character: next,
    message: `Consumed 1 Meal (${next.inventory.meals} remaining).`,
  };
}

export function consumePotionFromInventory(
  character: Character,
  itemId = 'healing-potion',
  catalog?: Record<string, ItemDefinition>,
): InventoryMutationResult {
  const def = resolveItemDef(itemId, catalog);
  const entry = character.inventory.backpack.find((e) => e.itemId === itemId && e.quantity > 0);
  if (!entry) {
    return { ok: false, character, message: `No ${def.name} available in backpack.` };
  }

  const removed = removeItemFromCharacter(character, itemId, 1, catalog);
  const next = removed.character;
  const prevEnd = next.endurance.current;
  const healDelta =
    def.effects?.find((e) => e.type === 'modifyEndurance')?.amount ?? 4;
  next.endurance.current = Math.min(
    next.endurance.maximum,
    next.endurance.current + healDelta,
  );
  const actualHeal = next.endurance.current - prevEnd;

  return {
    ok: true,
    character: next,
    message: `Drank ${def.name} (+${actualHeal} Endurance, now ${next.endurance.current}/${next.endurance.maximum}).`,
  };
}

function applyArmorBonus(char: Character, delta: number): void {
  if (delta === 0) return;
  char.endurance.maximum = Math.max(1, char.endurance.maximum + delta);
  if (delta > 0) {
    char.endurance.current = Math.min(char.endurance.maximum, char.endurance.current + delta);
  } else {
    char.endurance.current = Math.min(char.endurance.maximum, char.endurance.current);
  }
}
