<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { BOOK1_DISCIPLINES, MAX_BACKPACK_ITEMS, MAX_GOLD_CROWNS, MAX_WEAPONS } from '@/data/book1Rules';
import { getBackpackArticleCount, resolveItemDef } from '@/engine/inventory';
import { useGameStore } from '@/stores/gameStore';

const store = useGameStore();
const router = useRouter();

const state = computed(() => store.state);
const node = computed(() => store.currentNode);

const endurancePercent = computed(() => {
  if (!state.value || state.value.character.endurance.maximum <= 0) return 0;
  return Math.round(
    (state.value.character.endurance.current / state.value.character.endurance.maximum) *
      100,
  );
});

const disciplines = computed(() => {
  if (!state.value) return [];
  return state.value.character.disciplines.map((id) => {
    const def = BOOK1_DISCIPLINES.find((d) => d.id === id);
    return {
      id,
      name: def?.name ?? id,
      description: def?.description ?? '',
    };
  });
});

function itemName(id: string): string {
  return resolveItemDef(id, state.value?.adventure.items).name;
}
</script>

<template>
  <main class="page-container stack-lg">
    <div v-if="!state" class="panel stack-md">
      <h2>No Active Character</h2>
      <p class="muted-text">Create a character or load a saved game first.</p>
      <div>
        <button type="button" class="btn btn-primary" @click="router.push({ name: 'home' })">
          Return to Menu
        </button>
      </div>
    </div>

    <template v-else>
      <section class="panel stack-md">
        <div class="panel-header">
          <div>
            <h1 style="font-family: var(--font-story); font-size: 1.65rem">
              {{ state.character.name }} — Action Chart
            </h1>
            <div class="row-wrap">
              <span class="badge">{{ state.character.rank }}</span>
              <span
                class="badge"
                :class="state.character.gameMode === 'hard' ? 'badge-danger' : 'badge-gold'"
              >
                {{ state.character.gameMode === 'hard' ? 'Hard Mode' : 'Standard Mode' }}
              </span>
              <span
                class="badge"
                :class="
                  state.character.status === 'dead'
                    ? 'badge-danger'
                    : state.character.status === 'completed'
                      ? 'badge-success'
                      : 'badge-gold'
                "
              >
                {{
                  state.character.status === 'dead'
                    ? state.character.gameMode === 'hard'
                      ? 'Permanently Dead'
                      : 'Dead'
                    : state.character.status === 'completed'
                      ? 'Completed'
                      : 'Alive'
                }}
              </span>
            </div>
          </div>

          <button type="button" class="btn btn-primary" @click="router.push({ name: 'adventure' })">
            Back to Adventure
          </button>
        </div>

        <div class="sheet-grid">
          <div class="sheet-card">
            <span class="small-text">Combat Skill</span>
            <strong class="big-stat">{{ state.character.combatSkill.current }}</strong>
            <span class="small-text">Base: {{ state.character.combatSkill.base }}</span>
          </div>

          <div class="sheet-card">
            <span class="small-text">Endurance</span>
            <strong class="big-stat">
              {{ state.character.endurance.current }} / {{ state.character.endurance.maximum }}
            </strong>
            <div class="meter-track">
              <div
                class="meter-fill"
                :class="{ low: endurancePercent <= 30 }"
                :style="{ width: `${endurancePercent}%` }"
              />
            </div>
          </div>

          <div class="sheet-card">
            <span class="small-text">Current Adventure</span>
            <strong>{{ state.adventure.title }}</strong>
          </div>

          <div class="sheet-card">
            <span class="small-text">Current Section</span>
            <strong>{{ node?.title ?? state.currentNodeId }}</strong>
          </div>
        </div>
      </section>

      <section class="panel stack-md">
        <div class="panel-header">
          <h2 class="panel-title">Kai Disciplines</h2>
          <span v-if="state.character.weaponSkill" class="badge badge-gold">
            Weaponskill: {{ itemName(state.character.weaponSkill.weaponId) }} (+{{ state.character.weaponSkill.bonus }})
          </span>
        </div>

        <div class="disc-list">
          <div v-for="disc in disciplines" :key="disc.id" class="disc-item">
            <strong>{{ disc.name }}</strong>
            <p class="small-text" style="margin: 0.25rem 0 0">{{ disc.description }}</p>
          </div>
        </div>
      </section>

      <section class="panel stack-md">
        <div class="panel-header">
          <h2 class="panel-title">Carrying Locations & Equipment</h2>
          <span class="small-text">
            Gold {{ state.character.inventory.beltPouch.goldCrowns }}/{{ MAX_GOLD_CROWNS }} ·
            Pack {{ getBackpackArticleCount(state.character.inventory) }}/{{ MAX_BACKPACK_ITEMS }}
          </span>
        </div>

        <div class="disc-list">
          <div class="disc-item">
            <strong>Weapons ({{ state.character.inventory.weapons.length }}/{{ MAX_WEAPONS }})</strong>
            <p class="small-text" style="margin: 0.25rem 0 0">
              {{
                state.character.inventory.weapons.length
                  ? state.character.inventory.weapons.map(itemName).join(', ')
                  : 'None'
              }}
            </p>
          </div>

          <div class="disc-item">
            <strong>Worn Armor</strong>
            <p class="small-text" style="margin: 0.25rem 0 0">
              Head: {{ state.character.inventory.worn.head ? itemName(state.character.inventory.worn.head) : 'None' }}
              · Body: {{ state.character.inventory.worn.body ? itemName(state.character.inventory.worn.body) : 'None' }}
            </p>
          </div>

          <div class="disc-item">
            <strong>Backpack & Meals</strong>
            <p class="small-text" style="margin: 0.25rem 0 0">
              Meals: {{ state.character.inventory.meals }}
              <span v-if="state.character.inventory.backpack.length">
                · {{
                  state.character.inventory.backpack
                    .map((e) => `${itemName(e.itemId)}${e.quantity > 1 ? ` ×${e.quantity}` : ''}`)
                    .join(', ')
                }}
              </span>
            </p>
          </div>

          <div class="disc-item">
            <strong>Special Items</strong>
            <p class="small-text" style="margin: 0.25rem 0 0">
              {{
                state.character.inventory.specialItems.length
                  ? state.character.inventory.specialItems.map((e) => itemName(e.itemId)).join(', ')
                  : 'None'
              }}
            </p>
          </div>
        </div>
      </section>

      <section class="panel stack-md">
        <div class="panel-header">
          <h2 class="panel-title">Cross-Adventure Progression</h2>
        </div>
        <div class="row-wrap">
          <span class="badge">
            Completed Adventures: {{ state.character.progression.completedAdventures.length }}
          </span>
          <span class="badge badge-gold">
            Bonus Disciplines Available: {{ state.character.progression.additionalDisciplinesAvailable }}
          </span>
          <span v-if="state.character.progression.unlockedRank" class="badge">
            Unlocked Rank: {{ state.character.progression.unlockedRank }}
          </span>
        </div>
      </section>
    </template>
  </main>
</template>

<style scoped>
.sheet-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.75rem;
}

@media (min-width: 600px) {
  .sheet-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.sheet-card {
  padding: 0.85rem;
  border-radius: 4px;
  background:
    radial-gradient(circle at 18% 50%, rgba(218, 164, 73, 0.13), transparent 38%),
    linear-gradient(135deg, #3b2b1d, #211913);
  border: 1px solid #8a6c42;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.big-stat {
  font-family: var(--font-mono);
  font-size: 1.5rem;
  color: var(--accent-gold);
}

.disc-list {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.65rem;
}

@media (min-width: 640px) {
  .disc-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.disc-item {
  padding: 0.75rem;
  border-radius: 4px;
  border: 3px double #6f4b2d;
  background:
    repeating-linear-gradient(0deg, rgba(69, 43, 24, 0.025) 0 1px, transparent 1px 4px),
    linear-gradient(180deg, #d1b58a, #a9865b);
  color: #332419;
  box-shadow: inset 0 0 0 2px rgba(83, 49, 26, 0.08);
}

.disc-item strong {
  color: #332419;
}

.disc-item .small-text {
  color: #604932;
}
</style>
