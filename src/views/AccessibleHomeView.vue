<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import BrowserAdventureImporter from '@/components/BrowserAdventureImporter.vue';
import SaveLoadModal from '@/components/SaveLoadModal.vue';
import { useGameStore } from '@/stores/gameStore';

const store = useGameStore();
const router = useRouter();
const showLoadModal = ref(false);
const importNotice = ref<string | null>(null);
const importError = ref<string | null>(null);

function begin(): void {
  if (store.selectedAdventure) router.push({ name: 'accessible-create-character' });
}

function continueGame(): void {
  const save = store.mostRecentRestorableSave;
  if (save && store.loadSave(save.slotId)) router.push({ name: 'accessible-adventure' });
}

function loadSave(slotId: string): void {
  if (store.loadSave(slotId)) {
    showLoadModal.value = false;
    router.push({ name: 'accessible-adventure' });
  }
}

async function importAdventure(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  importNotice.value = null;
  importError.value = null;
  try {
    const result = store.importAdventureJsonText(await file.text());
    importNotice.value = `Loaded ${result.adventure.title}. ${Object.keys(result.adventure.nodes).length} sections available.`;
  } catch (error) {
    importError.value = error instanceof Error ? error.message : 'The adventure file could not be loaded.';
  } finally {
    input.value = '';
  }
}
</script>

<template>
  <main class="page-container accessible-home" aria-labelledby="accessible-home-title">
    <header class="accessible-page-header">
      <p class="eyebrow">Accessible reading mode</p>
      <h1 id="accessible-home-title">Start an adventure</h1>
      <p>Every control on this page is available by keyboard and labelled for screen readers.</p>
    </header>

    <section class="panel stack-md" aria-labelledby="adventure-selection-title">
      <div class="panel-header">
        <h2 id="adventure-selection-title" class="panel-title">Choose an adventure</h2>
        <label class="btn btn-sm" for="accessible-adventure-file">
          Import JSON
          <input id="accessible-adventure-file" class="sr-only" type="file" accept=".json,application/json" @change="importAdventure" />
        </label>
      </div>
      <p v-if="importNotice" class="success-banner" role="status">{{ importNotice }}</p>
      <p v-if="importError" class="error-banner" role="alert">{{ importError }}</p>

      <div v-if="store.adventureSummaries.length" class="accessible-adventure-list" role="listbox" aria-label="Available adventures">
        <button
          v-for="adventure in store.adventureSummaries"
          :key="adventure.id"
          type="button"
          class="accessible-adventure-option"
          :aria-selected="adventure.id === store.selectedAdventureId"
          @click="store.selectAdventure(adventure.id)"
        >
          <strong>{{ adventure.title }}</strong>
          <span>{{ adventure.nodeCount }} sections. {{ adventure.summary }}</span>
        </button>
      </div>
      <p v-else role="status">No adventure is loaded. Import licensed JSON or a local XHTML, ZIP, or EPUB source to begin.</p>

      <div class="accessible-home-actions">
        <button type="button" class="btn btn-primary" :disabled="!store.selectedAdventure" @click="begin">Create character</button>
        <button type="button" class="btn" :disabled="!store.mostRecentRestorableSave" @click="continueGame">Continue latest game</button>
        <button type="button" class="btn btn-ghost" @click="showLoadModal = true">Open saved games ({{ store.saves.length }})</button>
      </div>
      <p v-if="store.errorMessage" class="error-banner" role="alert">{{ store.errorMessage }}</p>
    </section>

    <BrowserAdventureImporter />

    <section class="panel stack-sm" aria-labelledby="accessible-help-title">
      <h2 id="accessible-help-title" class="panel-title">How this mode works</h2>
      <p>The story is presented in a linear reading order. Choices, dice outcomes, inventory interactions and combat controls are announced as they become available.</p>
      <button type="button" class="btn btn-ghost" @click="router.push({ name: 'home' })">Illustrated menu</button>
    </section>

    <SaveLoadModal
      v-if="showLoadModal"
      mode="load"
      :saves="store.saves"
      :can-save-current="false"
      :can-restore="store.canRestoreSave"
      @close="showLoadModal = false"
      @load-save="loadSave"
      @delete-save="store.deleteSave"
    />
  </main>
</template>

<style scoped>
.accessible-home { max-width: 860px; }
.accessible-page-header { margin-bottom: 1rem; }
.accessible-page-header h1 { font-family: var(--font-story); }
.accessible-page-header p:last-child { max-width: 65ch; color: var(--text-secondary); }
.eyebrow { margin: 0; color: var(--accent-gold); font-size: .78rem; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
.accessible-adventure-list { display: grid; gap: .75rem; }
.accessible-adventure-option { display: grid; gap: .25rem; width: 100%; padding: 1rem; border: 1px solid var(--border-accent); border-radius: var(--radius-sm); background: rgba(37,29,21,.72); color: var(--text-primary); text-align: left; cursor: pointer; }
.accessible-adventure-option[aria-selected="true"] { border-color: var(--accent-gold); box-shadow: inset 0 0 0 2px rgba(208,164,92,.22); }
.accessible-adventure-option span { color: var(--text-secondary); }
.accessible-home-actions { display: flex; flex-wrap: wrap; gap: .6rem; }
</style>
