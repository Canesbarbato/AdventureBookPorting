<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import BrowserAdventureImporter from '@/components/BrowserAdventureImporter.vue';
import SaveLoadModal from '@/components/SaveLoadModal.vue';
import { BOOK1_DISCIPLINES } from '@/data/book1Rules';
import {
  MAGNAKAI_DISCIPLINES,
  MAGNAKAI_ITEMS,
  MAGNAKAI_WEAPONMASTERY_OPTIONS,
} from '@/data/magnakaiRules';
import { useGameStore } from '@/stores/gameStore';

const store = useGameStore();
const router = useRouter();

const showLoadModal = ref(false);
const importNotice = ref<string | null>(null);
const importError = ref<string | null>(null);

const selectedCompletedSaveId = ref<string>('');
const selectedBonusDiscipline = ref<string>('');
const selectedMagnakaiDisciplines = ref<string[]>([]);
const selectedMagnakaiWeapons = ref<string[]>([]);

const selectedCompletedSave = computed(
  () =>
    store.completedSaves.find((s) => s.slotId === selectedCompletedSaveId.value) ??
    store.completedSaves[0] ??
    null,
);

const availableBonusDisciplines = computed(() => {
  if (!selectedCompletedSave.value) return [];
  const learned = new Set(selectedCompletedSave.value.character.disciplines);
  return BOOK1_DISCIPLINES.filter((d) => !learned.has(d.id));
});

const targetIsMagnakai = computed(
  () => store.selectedAdventure?.ruleProfileId === 'lone-wolf-magnakai',
);

const isMagnakaiTransition = computed(
  () =>
    targetIsMagnakai.value &&
    selectedCompletedSave.value?.character.ruleProfileId !== 'lone-wolf-magnakai',
);

const availableMagnakaiDisciplines = computed(() => {
  if (!selectedCompletedSave.value) return MAGNAKAI_DISCIPLINES;
  const learned = new Set(selectedCompletedSave.value.character.disciplines);
  return MAGNAKAI_DISCIPLINES.filter((discipline) => !learned.has(discipline.id));
});

const magnakaiTransitionReady = computed(
  () =>
    selectedMagnakaiDisciplines.value.length === 3 &&
    selectedMagnakaiWeapons.value.length === 3,
);

function toggleMagnakaiDiscipline(id: string): void {
  selectedMagnakaiDisciplines.value = selectedMagnakaiDisciplines.value.includes(id)
    ? selectedMagnakaiDisciplines.value.filter((item) => item !== id)
    : selectedMagnakaiDisciplines.value.length < 3
      ? [...selectedMagnakaiDisciplines.value, id]
      : selectedMagnakaiDisciplines.value;
}

function toggleMagnakaiWeapon(id: string): void {
  selectedMagnakaiWeapons.value = selectedMagnakaiWeapons.value.includes(id)
    ? selectedMagnakaiWeapons.value.filter((item) => item !== id)
    : selectedMagnakaiWeapons.value.length < 3
      ? [...selectedMagnakaiWeapons.value, id]
      : selectedMagnakaiWeapons.value;
}

function startNew() {
  if (!store.selectedAdventure) return;
  router.push({ name: 'create-character' });
}

function continueMostRecent() {
  const latest = store.mostRecentRestorableSave;
  if (!latest) return;
  if (store.loadSave(latest.slotId)) {
    router.push({ name: 'adventure' });
  }
}

function handleLoadSave(slotId: string) {
  if (store.loadSave(slotId)) {
    showLoadModal.value = false;
    router.push({ name: 'adventure' });
  }
}

function advanceCompletedHero() {
  if (!selectedCompletedSave.value || !store.selectedAdventure) return;
  if (isMagnakaiTransition.value) {
    if (!magnakaiTransitionReady.value) return;
    store.continueWithCompletedCharacter(
      selectedCompletedSave.value.slotId,
      store.selectedAdventure.id,
      undefined,
      undefined,
      selectedMagnakaiDisciplines.value,
      selectedMagnakaiWeapons.value,
    );
    router.push({ name: 'adventure' });
    return;
  }
  const bonusId =
    selectedCompletedSave.value.character.progression.additionalDisciplinesAvailable > 0
      ? selectedBonusDiscipline.value || availableBonusDisciplines.value[0]?.id
      : undefined;

  store.continueWithCompletedCharacter(
    selectedCompletedSave.value.slotId,
    store.selectedAdventure.id,
    bonusId,
  );
  router.push({ name: 'adventure' });
}

async function handleAdventureFileUpload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;

  importError.value = null;
  importNotice.value = null;

  try {
    const text = await file.text();
    const res = store.importAdventureJsonText(text);
    importNotice.value = `Loaded "${res.adventure.title}" (${Object.keys(res.adventure.nodes).length} sections)${res.warnings.length ? ` with ${res.warnings.length} validation note(s)` : ''}.`;
  } catch (err) {
    importError.value = err instanceof Error ? err.message : 'Failed to load adventure JSON.';
  } finally {
    input.value = '';
  }
}
</script>

<template>
  <main class="page-container stack-lg">
    <section class="panel hero-panel">
      <div class="stack-sm">
        <span class="badge badge-gold" style="align-self: flex-start">
          Interactive Solo Gamebook Engine
        </span>
        <h1 class="hero-title">Chronicle Engine</h1>
        <p class="muted-text" style="max-width: 62ch; margin-bottom: 0">
          Choose an adventure, create your hero and begin your journey. Your choices shape the story.
        </p>
        <p class="small-text legal-notice">
          Independent educational project. Sourcebook text and illustrations are not included in
          the public build. Import local content only when you are licensed to use it.
        </p>
      </div>

      <div v-if="store.mostRecentRestorableSave" class="resume-area">
        <p class="resume-label">Your journey awaits</p>
        <button type="button" class="btn btn-primary" @click="continueMostRecent">Continue Game</button>
      </div>

      <p v-if="store.errorMessage" class="error-banner" role="alert">
        {{ store.errorMessage }}
      </p>
    </section>

    <section
      v-if="store.completedSaves.length > 0 && store.selectedAdventure"
      class="panel stack-md"
      aria-label="Carry completed character to next adventure"
    >
      <div class="panel-header">
        <h2 class="panel-title">Carry Completed Hero Forward</h2>
        <span class="badge badge-success">Progression Ready</span>
      </div>
      <div class="progression-grid">
        <div>
          <label class="field-label" for="completed-hero-select">Completed Character</label>
          <select
            id="completed-hero-select"
            :value="selectedCompletedSave?.slotId"
            class="select-input"
            @change="selectedCompletedSaveId = ($event.target as HTMLSelectElement).value"
          >
            <option
              v-for="save in store.completedSaves"
              :key="save.slotId"
              :value="save.slotId"
            >
              {{ save.character.name }} ({{ save.character.rank }}) — {{ save.character.progression.completedAdventures.length }} completed
            </option>
          </select>
        </div>

        <div v-if="isMagnakaiTransition" class="magnakai-transition-options">
          <div>
            <label class="field-label">Choose 3 Magnakai Disciplines</label>
            <div class="progression-check-grid">
              <label
                v-for="discipline in availableMagnakaiDisciplines"
                :key="discipline.id"
                class="progression-check"
              >
                <input
                  type="checkbox"
                  :checked="selectedMagnakaiDisciplines.includes(discipline.id)"
                  :disabled="
                    !selectedMagnakaiDisciplines.includes(discipline.id) &&
                    selectedMagnakaiDisciplines.length >= 3
                  "
                  @change="toggleMagnakaiDiscipline(discipline.id)"
                />
                <span>{{ discipline.name }}</span>
              </label>
            </div>
            <span class="small-text">{{ selectedMagnakaiDisciplines.length }}/3 selected</span>
          </div>

          <div>
            <label class="field-label">Choose 3 Weaponmastery weapons</label>
            <div class="progression-check-grid">
              <label
                v-for="weaponId in MAGNAKAI_WEAPONMASTERY_OPTIONS"
                :key="weaponId"
                class="progression-check"
              >
                <input
                  type="checkbox"
                  :checked="selectedMagnakaiWeapons.includes(weaponId)"
                  :disabled="
                    !selectedMagnakaiWeapons.includes(weaponId) &&
                    selectedMagnakaiWeapons.length >= 3
                  "
                  @change="toggleMagnakaiWeapon(weaponId)"
                />
                <span>{{ MAGNAKAI_ITEMS[weaponId]?.name ?? weaponId }}</span>
              </label>
            </div>
            <span class="small-text">{{ selectedMagnakaiWeapons.length }}/3 selected</span>
          </div>
        </div>

        <div
          v-if="
            !isMagnakaiTransition &&
            selectedCompletedSave &&
            selectedCompletedSave.character.progression.additionalDisciplinesAvailable > 0
          "
        >
          <label class="field-label" for="bonus-disc-select">
            Select Bonus Kai Discipline (+1 Unlocked)
          </label>
          <select
            id="bonus-disc-select"
            v-model="selectedBonusDiscipline"
            class="select-input"
          >
            <option
              v-for="disc in availableBonusDisciplines"
              :key="disc.id"
              :value="disc.id"
            >
              {{ disc.name }}
            </option>
          </select>
        </div>
      </div>

      <div>
        <button
          type="button"
          class="btn btn-primary"
          :disabled="isMagnakaiTransition && !magnakaiTransitionReady"
          @click="advanceCompletedHero"
        >
          Embark on "{{ store.selectedAdventure.title }}" with {{ selectedCompletedSave?.character.name }}
        </button>
      </div>
    </section>

    <section class="panel stack-md" aria-label="Adventure selection">
      <div class="panel-header">
        <div><p class="section-kicker">Your next journey</p><h2 class="panel-title">Select Adventure</h2></div>
        <label class="btn btn-sm" tabindex="0">
          Import JSON
          <input
            type="file"
            accept=".json,application/json"
            class="sr-only"
            @change="handleAdventureFileUpload"
          />
        </label>
      </div>

      <p v-if="importNotice" class="success-banner">{{ importNotice }}</p>
      <p v-if="importError" class="error-banner" role="alert">{{ importError }}</p>

      <div v-if="store.adventureSummaries.length > 0" class="adventure-grid">
        <button
          v-for="adv in store.adventureSummaries"
          :key="adv.id"
          type="button"
          class="adventure-card"
          :class="{ selected: adv.id === store.selectedAdventureId }"
          :aria-pressed="adv.id === store.selectedAdventureId"
          @click="store.selectAdventure(adv.id)"
        >
          <div class="row-wrap" style="justify-content: space-between; width: 100%">
            <strong class="adv-title">{{ adv.title }}</strong>
            <span class="badge">{{ adv.nodeCount }} sections</span>
          </div>
          <span v-if="adv.subtitle" class="small-text">{{ adv.subtitle }}</span>
          <p class="muted-text" style="margin: 0.35rem 0 0; text-align: left">
            {{ adv.summary }}
          </p>
        </button>
      </div>

      <div v-else class="empty-adventures">
        <p class="muted-text">
          No adventure JSON files are currently loaded.
        </p>
        <p class="small-text" style="margin-bottom: 0">
          Locally normalized adventures load automatically during development, or use
          <strong>Import JSON</strong> above to load a licensed adventure file in the browser.
        </p>
      </div>
      <div class="adventure-action">
        <p class="small-text" v-if="store.selectedAdventure">Selected: <strong>{{ store.selectedAdventure.title }}</strong></p>
        <button type="button" class="btn btn-primary" :disabled="!store.selectedAdventure" @click="startNew">New Adventure</button>
      </div>
    </section>

    <section class="panel tools-panel" aria-labelledby="tools-title">
      <h2 id="tools-title" class="panel-title">Your tools</h2>
      <div class="tools-actions">
        <button type="button" class="btn btn-ghost" @click="showLoadModal = true">Saved Games ({{ store.saves.length }})</button>
        <button type="button" class="btn btn-ghost" @click="router.push({ name: 'story-creator' })">Story Creator</button>
        <button type="button" class="concept-link" @click="router.push({ name: 'layout-concept' })">Explore layout concepts <span aria-hidden="true">→</span></button>
      </div>
    </section>

    <BrowserAdventureImporter />

    <SaveLoadModal
      v-if="showLoadModal"
      mode="load"
      :saves="store.saves"
      :can-restore="store.canRestoreSave"
      @close="showLoadModal = false"
      @load-save="handleLoadSave"
      @delete-save="store.deleteSave"
    />
  </main>
</template>

<style scoped>
.resume-area { display: grid; gap: .45rem; justify-items: start; }
.resume-label, .section-kicker { margin: 0; color: var(--text-muted); font-size: .75rem; letter-spacing: .08em; text-transform: uppercase; }
.section-kicker { margin-bottom: .3rem; }
.adventure-action { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .75rem; padding-top: .5rem; }
.adventure-action p { margin: 0; }
.adventure-action p strong { color: var(--text-primary); }
.tools-panel, .tools-actions { display: flex; flex-wrap: wrap; align-items: center; gap: .75rem; }
.tools-panel { justify-content: space-between; }
@media (max-width: 640px) {
  .resume-area, .resume-area .btn, .adventure-action .btn { width: 100%; }
  .adventure-action, .tools-panel, .tools-actions { align-items: stretch; flex-direction: column; }
  .tools-actions .btn { width: 100%; }
}
.hero-panel {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: clamp(1.25rem, 3vw, 2rem);
  background: #142a21;
}

.concept-link {
  align-self: flex-start;
  padding: .25rem 0;
  border: 0;
  background: transparent;
  color: var(--text-secondary);
  font-size: .85rem;
  cursor: pointer;
}
.concept-link:hover { color: var(--accent-gold-hover); }

.hero-title {
  font-family: var(--font-story);
  font-size: clamp(1.85rem, 4vw, 2.5rem);
  margin: 0;
  line-height: 1.1;
}

.legal-notice {
  max-width: 70ch;
  color: var(--text-muted);
  border-left: 2px solid var(--border-accent);
  padding-left: 0.75rem;
}

.hero-actions {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

@media (min-width: 600px) {
  .hero-actions {
    flex-direction: row;
    flex-wrap: wrap;
  }
}

.progression-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.75rem;
}

.magnakai-transition-options {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
  padding: 0.9rem;
  border: 1px solid var(--border-accent);
  border-radius: var(--radius-md);
  background: rgba(32, 24, 18, 0.45);
}

.progression-check-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.5rem;
  margin: 0.5rem 0 0.35rem;
}

.progression-check {
  display: flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 2.4rem;
  padding: 0.45rem 0.55rem;
  border: 1px solid rgba(212, 168, 79, 0.35);
  border-radius: 4px;
  background: rgba(212, 168, 79, 0.06);
  cursor: pointer;
}

.progression-check:has(input:checked) {
  border-color: var(--accent-gold);
  background: rgba(212, 168, 79, 0.16);
}

@media (min-width: 640px) {
  .magnakai-transition-options {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 640px) {
  .progression-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.adventure-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.75rem;
}

@media (min-width: 680px) {
  .adventure-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.adventure-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.25rem;
  padding: 1rem;
  border-radius: 4px;
  border: 1px solid #527362;
  background: #162e24;
  color: #eff8e9;
  box-shadow: inset 0 0 0 2px rgba(83, 49, 26, 0.08);
  cursor: pointer;
  text-align: left;
  transition: filter 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}

.adventure-card:hover {
  filter: brightness(1.06);
  transform: translateY(-1px);
}

.adventure-card.selected {
  border-color: #a9e3b2;
  background: #234537;
  box-shadow: inset 3px 0 #a9e3b2, 0 4px 12px rgba(0, 0, 0, 0.25);
}

.adventure-card .adv-title {
  color: #eff8e9;
}

.adventure-card .small-text,
.adventure-card .muted-text {
  color: #c4d9c8;
}

.adventure-card .badge {
  border-color: #769b80;
  background: #19372b;
  color: #e2f5df;
}

.adv-title {
  font-family: var(--font-story);
  font-size: 1.1rem;
}

.empty-adventures {
  padding: 1rem;
  border-radius: 4px;
  border: 1px dashed var(--border-subtle);
  background: var(--bg-canvas);
}

.error-banner {
  margin: 0;
  padding: 0.65rem 0.85rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--accent-crimson);
  background: var(--accent-crimson-bg);
  color: #f6c7c7;
}

.success-banner {
  margin: 0;
  padding: 0.65rem 0.85rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--accent-emerald);
  background: var(--accent-emerald-bg);
  color: #b2ebd0;
}
@media (max-width: 640px) {
  .hero-panel { border: 0; box-shadow: none; padding: 1.25rem 0; background: transparent; }
  .progression-check-grid { grid-template-columns: 1fr; }
}
</style>
