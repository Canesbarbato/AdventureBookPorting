<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { BOOK1_DISCIPLINES, REQUIRED_BOOK1_DISCIPLINES, STARTING_EQUIPMENT_TABLE, WEAPONSKILL_TABLE } from '@/data/book1Rules';
import { createBook1Character } from '@/engine/characterCreation';
import { DiceService } from '@/services/dice';
import { useGameStore } from '@/stores/gameStore';
import type { GameMode } from '@/types/game';

const store = useGameStore();
const router = useRouter();
const dice = new DiceService();
const name = ref('Lone Wolf');
const mode = ref<GameMode>('standard');
const disciplines = ref(['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindblast']);
const rolls = ref({ combat: null as number | null, endurance: null as number | null, gold: null as number | null, equipment: null as number | null, weaponskill: null as number | null });
const adventure = computed(() => store.selectedAdventure);
const hasWeaponskill = computed(() => disciplines.value.includes('weaponskill'));
const canBegin = computed(() => disciplines.value.length === REQUIRED_BOOK1_DISCIPLINES && rolls.value.combat !== null && rolls.value.endurance !== null && rolls.value.gold !== null && rolls.value.equipment !== null && (!hasWeaponskill.value || rolls.value.weaponskill !== null));
const rollLabels = { combat: 'Combat Skill', endurance: 'Endurance', gold: 'Gold Crowns', equipment: 'Additional equipment', weaponskill: 'Weaponskill mastery' } as const;
type RollKey = keyof typeof rollLabels;

function toggleDiscipline(id: string): void {
  if (disciplines.value.includes(id)) disciplines.value = disciplines.value.filter((value) => value !== id);
  else if (disciplines.value.length < REQUIRED_BOOK1_DISCIPLINES) disciplines.value = [...disciplines.value, id];
}

function roll(key: RollKey): void {
  rolls.value[key] = dice.rollRandomTable(0, 9, rollLabels[key]).value;
}

function begin(): void {
  if (!adventure.value || !canBegin.value) return;
  const character = createBook1Character({ name: name.value.trim() || 'Lone Wolf', gameMode: mode.value, disciplines: disciplines.value, combatSkillBase: 10 + rolls.value.combat!, enduranceMax: 20 + rolls.value.endurance!, startingGold: rolls.value.gold!, bonusEquipmentRoll: rolls.value.equipment!, weaponSkillWeaponId: hasWeaponskill.value ? (WEAPONSKILL_TABLE[rolls.value.weaponskill!] ?? 'axe') : undefined, itemCatalog: adventure.value.items });
  store.startNewAdventure(adventure.value.id, character);
  router.push({ name: 'accessible-adventure' });
}
</script>

<template>
  <main class="page-container accessible-create" aria-labelledby="accessible-create-title">
    <header class="accessible-page-header">
      <p class="eyebrow">Accessible character creation</p>
      <h1 id="accessible-create-title">Prepare your hero</h1>
      <p>Complete each labelled section. Starting values use the same random tables as the illustrated mode.</p>
    </header>

    <form class="stack-md" @submit.prevent="begin">
      <fieldset class="panel stack-sm">
        <legend class="panel-title">Identity and mode</legend>
        <label class="field-label" for="accessible-character-name">Character name</label>
        <input id="accessible-character-name" v-model="name" class="text-input" autocomplete="name" />
        <label class="field-label" for="accessible-game-mode">Game mode</label>
        <select id="accessible-game-mode" v-model="mode" class="select-input">
          <option value="standard">Standard: saved checkpoints can be restored</option>
          <option value="hard">Hard: death permanently ends this character</option>
        </select>
      </fieldset>

      <fieldset class="panel stack-sm">
        <legend class="panel-title">Kai Disciplines</legend>
        <p id="discipline-help">Select exactly {{ REQUIRED_BOOK1_DISCIPLINES }} disciplines. {{ disciplines.length }} selected.</p>
        <label v-for="discipline in BOOK1_DISCIPLINES" :key="discipline.id" class="accessible-check">
          <input type="checkbox" :checked="disciplines.includes(discipline.id)" :disabled="!disciplines.includes(discipline.id) && disciplines.length >= REQUIRED_BOOK1_DISCIPLINES" :aria-describedby="`discipline-help discipline-${discipline.id}`" @change="toggleDiscipline(discipline.id)" />
          <span><strong>{{ discipline.name }}</strong><small :id="`discipline-${discipline.id}`">{{ discipline.description }}</small></span>
        </label>
      </fieldset>

      <fieldset class="panel stack-sm">
        <legend class="panel-title">Starting values</legend>
        <p>Roll every required table before beginning the adventure.</p>
        <div v-for="key in (['combat', 'endurance', 'gold', 'equipment'] as RollKey[])" :key="key" class="roll-row">
          <span><strong>{{ rollLabels[key] }}</strong><span v-if="rolls[key] !== null">: {{ rolls[key] }}</span></span>
          <button type="button" class="btn btn-sm" @click="roll(key)">{{ rolls[key] === null ? 'Roll' : 'Reroll' }} {{ rollLabels[key] }}</button>
        </div>
        <div v-if="hasWeaponskill" class="roll-row">
          <span><strong>Weaponskill</strong><span v-if="rolls.weaponskill !== null">: {{ WEAPONSKILL_TABLE[rolls.weaponskill] }}</span></span>
          <button type="button" class="btn btn-sm" @click="roll('weaponskill')">{{ rolls.weaponskill === null ? 'Roll' : 'Reroll' }} Weaponskill</button>
        </div>
        <p v-if="rolls.equipment !== null">Additional equipment: {{ STARTING_EQUIPMENT_TABLE[rolls.equipment]?.label ?? 'None' }}</p>
      </fieldset>

      <div class="accessible-create-actions">
        <button type="submit" class="btn btn-primary" :disabled="!canBegin">Begin accessible adventure</button>
        <button type="button" class="btn btn-ghost" @click="router.push({ name: 'accessible-home' })">Back to accessible menu</button>
      </div>
    </form>
  </main>
</template>

<style scoped>
.accessible-create { max-width: 860px; }
.accessible-page-header { margin-bottom: 1rem; }
.accessible-page-header h1 { font-family: var(--font-story); }
.accessible-page-header p:last-child { color: var(--text-secondary); }
.eyebrow { margin: 0; color: var(--accent-gold); font-size: .78rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.accessible-check { display: flex; align-items: flex-start; gap: .75rem; padding: .65rem 0; border-bottom: 1px solid var(--border-subtle); }
.accessible-check input { flex: 0 0 auto; width: 1.25rem; height: 1.25rem; margin-top: .15rem; }
.accessible-check span { display: grid; gap: .15rem; }
.accessible-check small { color: var(--text-secondary); }
.roll-row { display: flex; align-items: center; justify-content: space-between; gap: .75rem; padding: .7rem 0; border-bottom: 1px solid var(--border-subtle); }
.accessible-create-actions { display: flex; flex-wrap: wrap; gap: .6rem; }
@media (max-width: 640px) { .roll-row { align-items: flex-start; flex-direction: column; } }
</style>
