<script setup lang="ts">
import type { DiceRollRecord } from '@/types/game';

defineProps<{
  history: DiceRollRecord[];
  lastRoll: DiceRollRecord | null;
}>();

const emit = defineEmits<{
  rollDie: [];
  rollTable: [];
}>();
</script>

<template>
  <section class="panel dice-panel" aria-label="Dice and Random Table panel">
    <div class="panel-header">
      <h3 class="panel-title">Dice & Random Table</h3>
      <span v-if="lastRoll" class="badge badge-gold">
        Last: {{ lastRoll.value }}
      </span>
    </div>

    <div class="dice-controls">
      <button type="button" class="btn btn-block" @click="emit('rollDie')">
        Roll Die (1–6)
      </button>
      <button type="button" class="btn btn-block" @click="emit('rollTable')">
        Random Table (0–9)
      </button>
    </div>

    <div v-if="lastRoll" class="latest-roll" aria-live="polite">
      <div class="roll-number">{{ lastRoll.value }}</div>
      <div class="roll-meta">
        <div class="roll-kind">
          {{ lastRoll.type === 'die' ? `d${lastRoll.sides ?? 6}` : 'Random Table (0–9)' }}
        </div>
        <div class="small-text">{{ lastRoll.context ?? 'Manual roll' }}</div>
      </div>
    </div>

    <div v-if="history.length > 0" class="roll-history">
      <div class="small-text" style="margin-bottom: 0.35rem">Recent Rolls</div>
      <ul class="history-list">
        <li v-for="entry in history.slice(0, 6)" :key="entry.id" class="history-item">
          <span class="history-val">{{ entry.value }}</span>
          <span class="history-desc">
            {{ entry.context ?? (entry.type === 'die' ? 'Die' : 'Table') }}
          </span>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.dice-panel {
  background-image:
    linear-gradient(rgba(25, 21, 16, 0.86), rgba(25, 21, 16, 0.94)),
    url('../assets/prototype/play/random-table.png');
  background-position: center, center top;
  background-size: auto, 100% auto;
  background-repeat: repeat, no-repeat;
}

.dice-controls {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.6rem;
}

.latest-roll {
  margin-top: 0.85rem;
  padding: 0.75rem;
  border-radius: var(--radius-md);
  background: var(--bg-canvas);
  border: 1px solid var(--border-accent);
  display: flex;
  align-items: center;
  gap: 0.9rem;
}

.roll-number {
  width: 48px;
  height: 48px;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  color: var(--accent-gold);
  font-family: var(--font-mono);
  font-size: 1.5rem;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.roll-kind {
  font-weight: 700;
}

.roll-history {
  margin-top: 0.85rem;
  padding-top: 0.65rem;
  border-top: 1px solid var(--border-subtle);
}

.history-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
}

.history-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.85rem;
  color: var(--text-secondary);
}

.history-val {
  min-width: 24px;
  text-align: center;
  font-family: var(--font-mono);
  font-weight: 700;
  color: var(--accent-gold);
}

.history-desc {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
