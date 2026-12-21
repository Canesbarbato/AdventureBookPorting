<script setup lang="ts">
import AssetIcon from '@/components/AssetIcon.vue';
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
    <div class="combat-art" aria-hidden="true"></div>
    <div class="panel-header">
      <h3 class="panel-title">Combat Encounter</h3>
      <span class="badge badge-danger">Round {{ combat.round }}</span>
    </div>

    <div class="combatants-grid">
      <div class="combatant-card">
        <AssetIcon name="hero" :size="64" />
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
        <AssetIcon name="enemy" :size="64" />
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
.combat-art {
  width: 100%;
  aspect-ratio: 1.65;
  max-height: 15rem;
  margin-bottom: .85rem;
  background: #1d1219 url('../assets/pixel-ui/red-scene-frame.png') center / contain no-repeat;
  image-rendering: pixelated;
}

.combat-panel {
  border: 3px double #bb7864;
  border-radius: 0;
  outline: 1px solid #6f3433;
  outline-offset: -7px;
  background:
    repeating-linear-gradient(0deg, rgba(255, 139, 92, 0.025) 0 2px, transparent 2px 6px),
    linear-gradient(145deg, #301a20, #160f18);
  color: #fff1e3;
}

.combat-panel .panel-header { border-color: #b95b50; }
.combat-panel .panel-title { color: #ffd2ad; }
.combat-panel .badge { background: #28151b; border-color: #a75950; color: #ffe2cc; }
.combat-panel .btn-primary {
  background: #713032;
  border: 2px solid #e29b76;
  border-radius: 0;
  color: #fff4e8;
  box-shadow: inset 0 0 0 2px #3c181d, 3px 3px 0 #0c080d;
}
.combat-panel .btn-primary:hover:not(:disabled) { background: #944640; color: #fff; }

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
  background: #1d1219;
  border: 1px solid #855047;
  border-radius: 0;
  padding: 0.75rem;
}

.enemy-card {
  border-color: rgba(201, 74, 74, 0.55);
}

.ratio-banner {
  margin: 0.75rem 0;
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-sm);
  background: #492127;
  color: #fff0dd;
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
