<script setup lang="ts">
import { computed } from 'vue';
import { canEvadeCombat } from '@/engine/combat';
import type { Character, CombatState } from '@/types/game';

const props = defineProps<{
  combat: CombatState;
  character: Character;
}>();

const emit = defineEmits<{
  fightRound: [usePsiSurge?: boolean];
  evade: [usePsiSurge?: boolean];
}>();

const enemyPercent = computed(() => {
  if (props.combat.enemy.endurance <= 0) return 0;
  return Math.round((props.combat.enemyEndurance / props.combat.enemy.endurance) * 100);
});

const evadeAllowed = computed(() => canEvadeCombat(props.combat));
const canUsePsiSurge = computed(
  () =>
    props.character.disciplines.includes('magnakai-psi-surge') &&
    props.character.endurance.current > 6 &&
    !props.combat.enemy.immunities?.includes('psi-surge'),
);
</script>

<template>
  <section class="panel combat-panel" aria-label="Combat encounter">
    <div class="panel-header">
      <h3 class="panel-title">Combat Encounter</h3>
      <span class="badge badge-danger">Round {{ combat.round }}</span>
    </div>

    <div class="combatants-grid">
      <div class="combatant-card">
        <div class="small-text">{{ character.rank }}</div>
        <strong>{{ character.name }}</strong>
        <div class="row-wrap" style="margin-top: 0.35rem">
          <span class="badge">CS {{ character.combatSkill.current }}</span>
          <span class="badge">
            END {{ character.endurance.current }} / {{ character.endurance.maximum }}
          </span>
        </div>
        <div class="row-wrap" style="margin-top: 0.35rem">
          <span v-if="combat.weaponSkillApplied" class="badge badge-gold">
            Weaponskill +{{ character.weaponSkill?.bonus ?? 2 }}
          </span>
          <span v-if="combat.mindblastApplied" class="badge badge-gold">
            Mindblast +2
          </span>
          <span v-if="combat.magnakaiWeaponmasteryApplied" class="badge badge-gold">
            Weaponmastery +3
          </span>
          <span v-if="combat.psiSurgeApplied" class="badge badge-gold">
            Psi-surge +4 / −2 END
          </span>
        </div>
      </div>

      <div class="combatant-card enemy-card">
        <div class="small-text">Enemy</div>
        <strong>{{ combat.enemy.name }}</strong>
        <div class="row-wrap" style="margin-top: 0.35rem">
          <span class="badge badge-danger">CS {{ combat.enemy.combatSkill }}</span>
          <span class="badge badge-danger">
            END {{ combat.enemyEndurance }} / {{ combat.enemy.endurance }}
          </span>
        </div>
        <div v-if="combat.enemy.immunities?.includes('mindblast')" style="margin-top: 0.35rem">
          <span class="badge">Mindblast Immune</span>
        </div>
        <div class="meter-track" style="margin-top: 0.5rem">
          <div class="meter-fill low" :style="{ width: `${enemyPercent}%` }" />
        </div>
      </div>
    </div>

    <div class="ratio-banner">
      Combat Ratio:
      <strong>{{ combat.combatRatio >= 0 ? `+${combat.combatRatio}` : combat.combatRatio }}</strong>
    </div>

    <div class="combat-actions">
      <button type="button" class="btn btn-primary btn-block" @click="emit('fightRound', false)">
        Fight Combat Round
      </button>
      <button
        v-if="canUsePsiSurge"
        type="button"
        class="btn btn-block psi-surge-button"
        @click="emit('fightRound', true)"
      >
        Use Psi-surge (+4 CS, −2 END)
      </button>
      <button
        v-if="combat.evasionAllowed"
        type="button"
        class="btn btn-danger btn-block"
        :disabled="!evadeAllowed"
        title="Resolve round taking player damage only, ignore enemy damage, and leave combat"
        @click="emit('evade', false)"
      >
        {{
          evadeAllowed
            ? 'Evade Combat'
            : `Evade (after ${combat.evasionAfterRounds ?? 1} round)`
        }}
      </button>
    </div>

    <div v-if="combat.history.length" class="combat-log" aria-live="polite">
      <div v-for="entry in combat.history" :key="entry.round" class="log-line">
        {{ entry.summary }}
      </div>
    </div>
  </section>
</template>

<style scoped>
.combat-panel {
  border-color: var(--accent-crimson);
  background-image:
    linear-gradient(rgba(25, 21, 16, 0.86), rgba(25, 21, 16, 0.94)),
    url('../assets/prototype/play/combat-ratio-panel.png');
  background-position: center, center top;
  background-size: auto, 100% auto;
  background-repeat: repeat, no-repeat;
}

.combatants-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.65rem;
}

@media (min-width: 600px) {
  .combatants-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.combatant-card {
  background: var(--bg-canvas);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  padding: 0.75rem;
  background-image:
    linear-gradient(rgba(16, 13, 11, 0.82), rgba(16, 13, 11, 0.9)),
    url('../assets/prototype/play/combatant-plate.png');
  background-position: center, center;
  background-size: auto, cover;
}

.enemy-card {
  border-color: rgba(201, 74, 74, 0.55);
}

.ratio-banner {
  margin: 0.75rem 0;
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-sm);
  background: var(--bg-elevated);
  text-align: center;
  font-size: 0.92rem;
}

.combat-actions {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}

.psi-surge-button {
  border-color: rgba(130, 176, 214, 0.8);
  color: #b9dcf5;
  background: rgba(32, 75, 105, 0.5);
}

@media (min-width: 600px) {
  .combat-actions {
    flex-direction: row;
  }
}

.combat-log {
  margin-top: 0.85rem;
  max-height: 150px;
  overflow-y: auto;
  padding: 0.65rem 0.75rem;
  background: var(--bg-canvas);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-md);
  font-size: 0.86rem;
  color: var(--text-secondary);
}

.log-line + .log-line {
  margin-top: 0.35rem;
  padding-top: 0.35rem;
  border-top: 1px solid rgba(44, 51, 69, 0.5);
}
</style>
