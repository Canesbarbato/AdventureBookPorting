<script setup lang="ts">
import AssetIcon from '@/components/AssetIcon.vue';
import { computed } from 'vue';
import { MAX_BACKPACK_ITEMS, MAX_GOLD_CROWNS, MAX_WEAPONS } from '@/data/book1Rules';
import { getBackpackArticleCount, resolveItemDef } from '@/engine/inventory';
import type { Character, ItemDefinition } from '@/types/game';

const props = defineProps<{
  character: Character;
  itemCatalog?: Record<string, ItemDefinition>;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  equipItem: [itemId: string];
  unequipItem: [itemId: string];
  removeItem: [itemId: string];
  transferToSpecial: [itemId: string];
  drinkPotion: [itemId: string];
  eatMeal: [wilderness: boolean];
}>();

const backpackCount = computed(() => getBackpackArticleCount(props.character.inventory));
const hasHunting = computed(() => props.character.disciplines.includes('hunting'));

function itemName(itemId: string): string {
  return resolveItemDef(itemId, props.itemCatalog).name;
}

function itemDesc(itemId: string): string {
  return resolveItemDef(itemId, props.itemCatalog).description ?? '';
}

function isArmor(itemId: string): boolean {
  const def = resolveItemDef(itemId, props.itemCatalog);
  return def.carryingLocation === 'head' || def.carryingLocation === 'body';
}

function isPotion(itemId: string): boolean {
  return resolveItemDef(itemId, props.itemCatalog).category === 'potion';
}

function isWorn(itemId: string): boolean {
  return (
    props.character.inventory.worn.head === itemId ||
    props.character.inventory.worn.body === itemId
  );
}
</script>

<template>
  <section class="panel stack-md" aria-label="Action Chart Inventory">
    <div class="panel-header">
      <h3 class="panel-title">Action Chart & Pack</h3>
      <span class="small-text">
        Gold {{ character.inventory.beltPouch.goldCrowns }}/{{ MAX_GOLD_CROWNS }}
      </span>
    </div>

    <!-- Belt Pouch & Meals -->
    <div class="provisions-row">
      <div class="provision-chip">
        <AssetIcon name="gold-crowns" :size="40" />
        <span class="small-text">Belt Pouch</span>
        <strong>{{ character.inventory.beltPouch.goldCrowns }} / {{ MAX_GOLD_CROWNS }} GC</strong>
      </div>
      <div class="provision-chip">
        <AssetIcon name="meal" :size="40" />
        <span class="small-text">Meals (in Backpack)</span>
        <div class="row-wrap">
          <strong>{{ character.inventory.meals }}</strong>
          <button
            v-if="character.inventory.meals > 0"
            type="button"
            class="btn btn-sm"
            :disabled="disabled"
            @click="emit('eatMeal', false)"
          >
            Eat Meal
          </button>
          <button
            v-if="hasHunting"
            type="button"
            class="btn btn-sm btn-ghost"
            :disabled="disabled"
            title="Hunting discipline satisfies wilderness meals without spending a Meal"
            @click="emit('eatMeal', true)"
          >
            Hunt
          </button>
        </div>
      </div>
    </div>

    <!-- Weapons (max 2) -->
    <div class="inv-section">
      <div class="inv-section-head">
        <span class="small-text">Weapons ({{ character.inventory.weapons.length }}/{{ MAX_WEAPONS }})</span>
        <span v-if="character.weaponSkill" class="badge badge-gold">
          Mastery: {{ itemName(character.weaponSkill.weaponId) }} (+{{ character.weaponSkill.bonus }})
        </span>
      </div>
      <ul v-if="character.inventory.weapons.length" class="item-list">
        <li
          v-for="(wId, idx) in character.inventory.weapons"
          :key="`${wId}-${idx}`"
          class="item-row"
        >
          <div class="item-info">
            <div class="row-wrap">
              <strong>{{ itemName(wId) }}</strong>
              <span
                v-if="character.inventory.handCarried.includes(wId)"
                class="badge badge-gold"
              >
                In Hand
              </span>
            </div>
            <p v-if="itemDesc(wId)" class="small-text" style="margin: 0.2rem 0 0">
              {{ itemDesc(wId) }}
            </p>
          </div>
          <div class="row-wrap">
            <button
              v-if="!character.inventory.handCarried.includes(wId)"
              type="button"
              class="btn btn-sm"
              :disabled="disabled"
              @click="emit('equipItem', wId)"
            >
              Hold
            </button>
            <button
              v-else
              type="button"
              class="btn btn-sm btn-ghost"
              :disabled="disabled"
              @click="emit('unequipItem', wId)"
            >
              Sheathe
            </button>
            <button
              type="button"
              class="btn btn-sm btn-danger"
              :disabled="disabled"
              @click="emit('removeItem', wId)"
            >
              Drop
            </button>
          </div>
        </li>
      </ul>
      <p v-else class="small-text" style="margin: 0">No weapons carried.</p>
    </div>

    <!-- Worn Equipment -->
    <div class="inv-section">
      <div class="inv-section-head">
        <span class="small-text">Worn Equipment</span>
      </div>
      <div class="row-wrap">
        <span class="badge">
          Head: {{ character.inventory.worn.head ? itemName(character.inventory.worn.head) : 'None' }}
        </span>
        <span class="badge">
          Body: {{ character.inventory.worn.body ? itemName(character.inventory.worn.body) : 'None' }}
        </span>
      </div>
    </div>

    <!-- Backpack (max 8 incl. Meals) -->
    <div class="inv-section">
      <div class="inv-section-head">
        <span class="small-text">
          Backpack ({{ backpackCount }}/{{ MAX_BACKPACK_ITEMS }} incl. Meals)
        </span>
      </div>
      <ul v-if="character.inventory.backpack.length" class="item-list">
        <li
          v-for="entry in character.inventory.backpack"
          :key="entry.itemId"
          class="item-row"
        >
          <div class="item-info">
            <div class="row-wrap">
              <strong>{{ itemName(entry.itemId) }}</strong>
              <span v-if="entry.quantity > 1" class="badge">×{{ entry.quantity }}</span>
            </div>
            <p v-if="itemDesc(entry.itemId)" class="small-text" style="margin: 0.2rem 0 0">
              {{ itemDesc(entry.itemId) }}
            </p>
          </div>
          <div class="row-wrap">
            <button
              v-if="isPotion(entry.itemId)"
              type="button"
              class="btn btn-sm btn-primary"
              :disabled="disabled"
              @click="emit('drinkPotion', entry.itemId)"
            >
              Drink
            </button>
            <button
              type="button"
              class="btn btn-sm btn-ghost"
              :disabled="disabled"
              @click="emit('transferToSpecial', entry.itemId)"
            >
              → Special
            </button>
            <button
              type="button"
              class="btn btn-sm btn-danger"
              :disabled="disabled"
              @click="emit('removeItem', entry.itemId)"
            >
              Drop
            </button>
          </div>
        </li>
      </ul>
      <p v-else class="small-text" style="margin: 0">No non-meal items in backpack.</p>
    </div>

    <!-- Special Items -->
    <div class="inv-section">
      <div class="inv-section-head">
        <span class="small-text">Special Items ({{ character.inventory.specialItems.length }})</span>
      </div>
      <ul v-if="character.inventory.specialItems.length" class="item-list">
        <li
          v-for="entry in character.inventory.specialItems"
          :key="entry.itemId"
          class="item-row"
        >
          <div class="item-info">
            <div class="row-wrap">
              <strong>{{ itemName(entry.itemId) }}</strong>
              <span v-if="entry.quantity > 1" class="badge">×{{ entry.quantity }}</span>
              <span v-if="isWorn(entry.itemId)" class="badge badge-success">Worn</span>
            </div>
            <p v-if="itemDesc(entry.itemId)" class="small-text" style="margin: 0.2rem 0 0">
              {{ itemDesc(entry.itemId) }}
            </p>
          </div>
          <div class="row-wrap">
            <button
              v-if="isArmor(entry.itemId) && !isWorn(entry.itemId)"
              type="button"
              class="btn btn-sm"
              :disabled="disabled"
              @click="emit('equipItem', entry.itemId)"
            >
              Equip
            </button>
            <button
              v-if="isArmor(entry.itemId) && isWorn(entry.itemId)"
              type="button"
              class="btn btn-sm btn-ghost"
              :disabled="disabled"
              @click="emit('unequipItem', entry.itemId)"
            >
              Unequip
            </button>
            <button
              type="button"
              class="btn btn-sm btn-danger"
              :disabled="disabled"
              @click="emit('removeItem', entry.itemId)"
            >
              Drop
            </button>
          </div>
        </li>
      </ul>
      <p v-else class="small-text" style="margin: 0">No Special Items carried.</p>
    </div>
  </section>
</template>

<style scoped>
.provisions-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
}

.provision-chip {
  background: var(--bg-canvas);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 0.55rem 0.75rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.inv-section {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
  padding-top: 0.65rem;
  border-top: 1px solid var(--border-subtle);
}

.inv-section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.item-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.item-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0.65rem 0.75rem;
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
}

.item-info {
  flex: 1;
}
@media (max-width: 640px) {
  .provisions-row { grid-template-columns: 1fr; }
  .provision-chip, .item-row { border: 0; }
  .inv-section { border: 0; padding-top: 1.5rem; background: url('/assets/pixel-ui/green-divider.svg') center top / min(100%, 28rem) 1rem no-repeat; }
}
</style>
