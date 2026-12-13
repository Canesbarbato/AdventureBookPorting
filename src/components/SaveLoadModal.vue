<script setup lang="ts">
import { ref } from 'vue';
import type { GameSave } from '@/types/game';

const props = defineProps<{
  mode: 'save' | 'load';
  saves: GameSave[];
  canSaveCurrent?: boolean;
  canRestore: (save: GameSave) => boolean;
}>();

const emit = defineEmits<{
  close: [];
  saveNew: [slotName: string];
  overwriteSave: [slotId: string, slotName: string];
  loadSave: [slotId: string];
  deleteSave: [slotId: string];
}>();

const newSlotName = ref('Checkpoint');

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

function handleSaveNew() {
  const trimmed = newSlotName.value.trim() || 'Manual Save';
  emit('saveNew', trimmed);
  newSlotName.value = 'Checkpoint';
}
</script>

<template>
  <div
    class="modal-backdrop"
    role="dialog"
    aria-modal="true"
    :aria-label="props.mode === 'save' ? 'Save game' : 'Load game'"
  >
    <div class="panel modal-card">
      <div class="panel-header">
        <h2 class="panel-title">
          {{ props.mode === 'save' ? 'Save Progress' : 'Saved Games' }}
        </h2>
        <button type="button" class="btn btn-sm btn-ghost" @click="emit('close')">
          Close
        </button>
      </div>

      <div v-if="props.mode === 'save' && canSaveCurrent" class="new-save-box">
        <label class="field-label" for="new-slot-name">Create New Save Slot</label>
        <div class="save-form-row">
          <input
            id="new-slot-name"
            v-model="newSlotName"
            type="text"
            class="text-input"
            maxlength="40"
            placeholder="Slot name (e.g. Before the Ambush)"
          />
          <button type="button" class="btn btn-primary" @click="handleSaveNew">
            Save Slot
          </button>
        </div>
      </div>

      <div v-if="saves.length > 0" class="slots-list">
        <div v-for="save in saves" :key="save.slotId" class="slot-row">
          <div class="slot-meta">
            <div class="row-wrap">
              <strong>{{ save.slotName }}</strong>
              <span
                class="badge"
                :class="save.character.gameMode === 'hard' ? 'badge-danger' : 'badge-gold'"
              >
                {{ save.character.gameMode === 'hard' ? 'Hard' : 'Standard' }}
              </span>
              <span v-if="!canRestore(save)" class="badge badge-danger">
                Permanently Dead
              </span>
              <span v-else-if="save.character.status === 'completed'" class="badge badge-success">
                Completed
              </span>
            </div>
            <div class="small-text">
              {{ save.character.name }} ({{ save.character.rank }}) · {{ save.adventureTitle }}
            </div>
            <div class="small-text">
              Saved: {{ formatTime(save.updatedAt) }}
            </div>
          </div>

          <div class="slot-actions">
            <button
              v-if="props.mode === 'save' && canSaveCurrent"
              type="button"
              class="btn btn-sm"
              @click="emit('overwriteSave', save.slotId, save.slotName)"
            >
              Overwrite
            </button>
            <button
              v-if="props.mode === 'load'"
              type="button"
              class="btn btn-sm btn-primary"
              :disabled="!canRestore(save)"
              @click="emit('loadSave', save.slotId)"
            >
              {{ canRestore(save) ? 'Load' : 'Locked' }}
            </button>
            <button
              type="button"
              class="btn btn-sm btn-danger"
              @click="emit('deleteSave', save.slotId)"
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      <p v-else class="muted-text" style="margin: 0.75rem 0 0">
        No saved games found yet.
      </p>
    </div>
  </div>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 50;
  background: rgba(6, 8, 12, 0.78);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.modal-card {
  width: 100%;
  max-width: 560px;
  max-height: 85vh;
  overflow-y: auto;
}

.new-save-box {
  margin-bottom: 1rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border-subtle);
}

.save-form-row {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

@media (min-width: 520px) {
  .save-form-row {
    flex-direction: row;
  }
}

.slots-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.slot-row {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 0.75rem;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
}

@media (min-width: 520px) {
  .slot-row {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.slot-actions {
  display: flex;
  gap: 0.45rem;
  flex-wrap: wrap;
}
</style>
