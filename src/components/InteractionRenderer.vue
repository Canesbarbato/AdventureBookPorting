<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { listInventoryAtLocation, resolveItemDef } from '@/engine/inventory';
import type {
  Character,
  Interaction,
  ItemDefinition,
} from '@/types/game';
import type {
  EvaluatedInteractionOption,
  InteractionResolution,
} from '@/engine/gameEngine';

const props = defineProps<{
  interaction: Interaction;
  options: EvaluatedInteractionOption[];
  character: Character;
  itemCatalog?: Record<string, ItemDefinition>;
  confirmation: string | null;
}>();

const emit = defineEmits<{
  resolve: [resolution: InteractionResolution];
}>();

const selectedOptionIds = ref<string[]>([]);
const selectedItemId = ref<string | null>(null);
const amountValues = ref<Record<number, string>>({});

const selectedOptions = computed(() =>
  (props.interaction.options ?? []).filter((option) =>
    selectedOptionIds.value.includes(option.id),
  ),
);

const selectedEffects = computed(() =>
  selectedOptions.value.flatMap((option) => option.effects),
);

const unresolvedGoldEffects = computed(() =>
  selectedEffects.value.flatMap((effect, effectIndex) =>
    effect.type === 'addGold' && effect.amount == null
      ? [{ effect, effectIndex }]
      : [],
  ),
);

const sourceItems = computed(() => {
  if (props.interaction.type !== 'itemSelection' || !props.interaction.source) {
    return [];
  }
  return listInventoryAtLocation(
    props.character,
    props.interaction.source,
  );
});

watch(
  () => props.interaction.id,
  () => {
    selectedOptionIds.value = [];
    selectedItemId.value = null;
    amountValues.value = {};
  },
  { immediate: true },
);

function chooseOption(optionId: string): void {
  const isSelected = selectedOptionIds.value.includes(optionId);
  if (props.interaction.selectionMode === 'single') {
    selectedOptionIds.value = [optionId];
  } else {
    selectedOptionIds.value = isSelected
      ? selectedOptionIds.value.filter((id) => id !== optionId)
      : [...selectedOptionIds.value, optionId];
  }
  amountValues.value = {};
}

function itemName(itemId: string): string {
  return resolveItemDef(itemId, props.itemCatalog).name;
}

function canConfirmChoice(): boolean {
  return (
    selectedOptionIds.value.length > 0 &&
    unresolvedGoldEffects.value.every(({ effectIndex }) => {
      const value = amountValues.value[effectIndex];
      return value !== undefined && value.trim() !== '' && Number.isInteger(Number(value));
    })
  );
}

function confirmChoice(): void {
  if (!canConfirmChoice()) return;
  const amountOverrides = Object.fromEntries(
    unresolvedGoldEffects.value.map(({ effectIndex }) => [
      effectIndex,
      Number(amountValues.value[effectIndex]),
    ]),
  );
  emit('resolve', {
    optionIds: selectedOptions.value.map((option) => option.id),
    amountOverrides,
  });
}
</script>

<template>
  <section class="interaction-panel" aria-live="polite">
    <div v-if="confirmation" class="interaction-confirmation" role="status">
      {{ confirmation }}
    </div>

    <div class="interaction-frame">
      <p class="interaction-kicker">Your decision</p>
      <h2 class="interaction-prompt">{{ interaction.prompt }}</h2>
      <p v-if="interaction.reviewRequired" class="interaction-review">
        Review the choices carefully and resolve only what the passage allows.
      </p>

      <fieldset v-if="interaction.type === 'itemChoice'" class="interaction-options">
        <legend class="sr-only">Available decisions</legend>
        <div
          v-for="entry in options"
          :key="entry.option.id"
          class="interaction-option-wrap"
        >
          <button
            type="button"
            class="interaction-option"
            :class="{ selected: selectedOptionIds.includes(entry.option.id) }"
            :disabled="!entry.available"
            :aria-pressed="selectedOptionIds.includes(entry.option.id)"
            @click="chooseOption(entry.option.id)"
          >
            {{ entry.option.label }}
          </button>
          <p v-if="!entry.available" class="interaction-disabled-reason">
            <span class="sr-only">Unavailable:</span>
            {{ entry.disabledReason }}
          </p>
        </div>

        <div
          v-for="entry in unresolvedGoldEffects"
          :key="`gold-${entry.effectIndex}`"
          class="gold-resolution"
        >
          <label :for="`gold-amount-${interaction.id}-${entry.effectIndex}`">
            How many Gold Crowns does the passage award?
          </label>
          <input
            :id="`gold-amount-${interaction.id}-${entry.effectIndex}`"
            v-model="amountValues[entry.effectIndex]"
            type="number"
            min="0"
            step="1"
            inputmode="numeric"
          />
          <span class="small-text">
            This value is not specified in the parsed effect. Enter the amount only if known.
          </span>
        </div>

        <button
          type="button"
          class="btn btn-primary btn-block"
          :disabled="!canConfirmChoice()"
          @click="confirmChoice"
        >
          Confirm selection
        </button>
      </fieldset>

      <fieldset v-else class="interaction-options">
        <legend class="sr-only">Choose an item</legend>
        <p v-if="sourceItems.length" class="small-text">
          Select one item from {{ interaction.source }}:
        </p>
        <button
          v-for="entry in sourceItems"
          :key="entry.itemId"
          type="button"
          class="interaction-option"
          :class="{ selected: selectedItemId === entry.itemId }"
          :aria-pressed="selectedItemId === entry.itemId"
          @click="selectedItemId = entry.itemId"
        >
          {{ itemName(entry.itemId) }}
          <span v-if="entry.quantity > 1"> ({{ entry.quantity }} available)</span>
        </button>

        <p v-if="!sourceItems.length" class="small-text" role="status">
          There are no items in this location to select.
        </p>

        <div class="row-wrap">
          <button
            type="button"
            class="btn btn-primary"
            :disabled="sourceItems.length > 0 && !selectedItemId"
            @click="emit('resolve', { selectedItemId: selectedItemId ?? undefined })"
          >
            Confirm item
          </button>
          <button
            v-if="interaction.cancelAllowed"
            type="button"
            class="btn btn-ghost"
            @click="emit('resolve', { cancel: true })"
          >
            Cancel
          </button>
        </div>
      </fieldset>
    </div>
  </section>
</template>

<style scoped>
.interaction-panel {
  display: grid;
  gap: 0.75rem;
}

.interaction-frame {
  display: grid;
  gap: 0.75rem;
  padding: clamp(1rem, 4vw, 1.4rem);
  border: 3px double #71947b;
  outline: 1px solid rgba(154, 207, 165, 0.3);
  outline-offset: -7px;
  background: linear-gradient(180deg, #18372b, #0d211a);
  color: #f0f7ea;
}

.interaction-kicker {
  margin: 0;
  color: #b7dfbb;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.interaction-prompt {
  margin: 0;
  font-family: var(--font-story);
  font-size: clamp(1.15rem, 4vw, 1.45rem);
  line-height: 1.35;
}

.interaction-review,
.interaction-disabled-reason {
  margin: 0;
  color: #c9dbc9;
  font-size: 0.88rem;
}

.interaction-options {
  display: grid;
  gap: 0.65rem;
}

.interaction-options {
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.interaction-option {
  width: 100%;
  min-height: 3.25rem;
  padding: 0.8rem 1rem;
  border: 2px solid #71947b;
  border-radius: 4px;
  background: #193b2e;
  color: #f2f7e9;
  text-align: left;
  font: inherit;
  cursor: pointer;
}

.interaction-option.selected {
  border-color: #b6e6b9;
  box-shadow: inset 0 0 0 2px rgba(182, 230, 185, 0.2);
  background: #2c6044;
}

.interaction-option:disabled {
  color: #b4c6b3;
  opacity: 0.58;
  cursor: not-allowed;
}

.interaction-disabled-reason {
  padding: 0 0.3rem;
}

.gold-resolution {
  display: grid;
  gap: 0.35rem;
  padding: 0.75rem;
  border: 1px solid #71947b;
  background: #142c22;
}

.gold-resolution input {
  width: 100%;
  min-height: 2.8rem;
  padding: 0.6rem;
  border: 1px solid #71947b;
  border-radius: 3px;
  background: #e3f0e2;
  color: #11251a;
  font: inherit;
}

.interaction-confirmation {
  padding: 0.7rem 0.85rem;
  border: 1px solid var(--accent-emerald);
  border-radius: var(--radius-md);
  background: var(--accent-emerald-bg);
  color: #b2ebd0;
}

@media (min-width: 700px) {
  .interaction-option {
    min-height: 3.5rem;
  }
}
</style>
