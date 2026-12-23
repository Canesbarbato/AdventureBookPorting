<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { BOOK1_DISCIPLINES } from '@/data/book1Rules';
import { getRuleProfile } from '@/rules/profiles';
import type { Character } from '@/types/game';

const props = defineProps<{
  character: Character;
}>();

const router = useRouter();
const expanded = ref(false);

const endurancePercent = computed(() => {
  if (props.character.endurance.maximum <= 0) return 0;
  return Math.round(
    (props.character.endurance.current / props.character.endurance.maximum) * 100,
  );
});

const isLowEndurance = computed(() => endurancePercent.value <= 30);

const ruleProfile = computed(() => {
  try {
    return getRuleProfile(props.character.ruleProfileId ?? 'lone-wolf-kai');
  } catch {
    return getRuleProfile('lone-wolf-kai');
  }
});

const resolvedDisciplines = computed(() =>
  props.character.disciplines.map((id) => {
    const def = BOOK1_DISCIPLINES.find((d) => d.id === id);
    return {
      id,
      name: def?.name ?? id,
      description: def?.description ?? '',
    };
  }),
);
</script>

<template>
  <section class="panel summary-bar" aria-label="Character summary">
    <div class="summary-top">
      <div class="summary-identity">
        <div class="row-wrap">
          <strong class="char-name">{{ character.name }}</strong>
          <span class="badge">{{ character.rank }}</span>
          <span class="badge badge-profile">{{ ruleProfile.name }}</span>
          <span
            class="badge"
            :class="character.gameMode === 'hard' ? 'badge-danger' : 'badge-gold'"
          >
            {{ character.gameMode === 'hard' ? 'Hard Mode' : 'Standard' }}
          </span>
          <span v-if="character.status === 'dead'" class="badge badge-danger">
            {{ character.gameMode === 'hard' ? 'Permanently Dead' : 'Fallen' }}
          </span>
          <span v-else-if="character.status === 'completed'" class="badge badge-success">
            Completed
          </span>
        </div>

        <div class="stat-pills">
          <span class="stat-pill">
            <span class="stat-label">CS</span>
            <span class="stat-val">{{ character.combatSkill.current }}</span>
          </span>
          <span class="stat-pill" :class="{ 'stat-low': isLowEndurance }">
            <span class="stat-label">END</span>
            <span class="stat-val">
              {{ character.endurance.current }} / {{ character.endurance.maximum }}
            </span>
          </span>
          <span class="stat-pill secondary-stat">
            <span class="stat-label">Gold</span>
            <span class="stat-val">{{ character.inventory.beltPouch.goldCrowns }}</span>
          </span>
          <span class="stat-pill secondary-stat">
            <span class="stat-label">Meals</span>
            <span class="stat-val">{{ character.inventory.meals }}</span>
          </span>
        </div>
      </div>

      <div class="summary-actions">
        <button
          type="button"
          class="btn btn-sm btn-ghost"
          :aria-expanded="expanded"
          @click="expanded = !expanded"
        >
          {{ expanded ? 'Hide Details' : 'Details' }}
        </button>
      </div>
    </div>

    <div class="meter-track" style="margin-top: 0.65rem">
      <div
        class="meter-fill"
        :class="{ low: isLowEndurance }"
        :style="{ width: `${endurancePercent}%` }"
      />
    </div>

    <div v-if="expanded" class="summary-details">
      <div class="mobile-resources small-text">Gold {{ character.inventory.beltPouch.goldCrowns }} · Meals {{ character.inventory.meals }}</div>
      <div>
        <div class="small-text" style="margin-bottom: 0.35rem">
          {{ ruleProfile.name }} abilities
        </div>
        <div class="row-wrap">
          <span
            v-for="disc in resolvedDisciplines"
            :key="disc.id"
            class="badge"
            :title="disc.description"
          >
            {{ disc.name }}
          </span>
        </div>
      </div>

      <div class="row-wrap" style="justify-content: flex-end">
        <button
          type="button"
          class="btn btn-sm"
          @click="router.push({ name: 'character-sheet' })"
        >
          Open Action Chart
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.summary-top {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-start;
  gap: 0.75rem;
}

.summary-identity {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  flex: 1;
  min-width: 0;
}

.char-name {
  font-size: 1.05rem;
}

.badge-profile {
  border-color: rgba(208, 164, 92, 0.65);
  color: var(--accent-gold);
}

.stat-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.stat-pill {
  display: inline-flex;
  align-items: baseline;
  gap: 0.35rem;
  padding: 0.25rem 0.6rem;
  border-radius: var(--radius-sm);
  background: var(--bg-canvas);
  border: 1px solid var(--border-subtle);
}

.stat-pill.stat-low {
  border-color: var(--accent-crimson);
  color: #f6b8b8;
}

.stat-label {
  font-size: 0.72rem;
  text-transform: uppercase;
  color: var(--text-muted);
}

.stat-val {
  font-family: var(--font-mono);
  font-weight: 700;
  font-size: 0.92rem;
}

.summary-details {
  margin-top: 0.85rem;
  padding-top: 0.75rem;
  border-top: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.mobile-resources { display: none; }
@media (max-width: 600px) {
  .summary-bar { padding: .75rem; }
  .summary-top { align-items: center; }
  .summary-identity { flex: 1 1 100%; }
  .summary-actions { width: 100%; }
  .summary-actions .btn { width: 100%; min-height: 44px; }
  .stat-pill.secondary-stat { display: none; }
  .mobile-resources { display: block; }
}
</style>
