<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CombatPanel from '@/components/CombatPanel.vue';
import InteractionRenderer from '@/components/InteractionRenderer.vue';
import SaveLoadModal from '@/components/SaveLoadModal.vue';
import { useGameStore } from '@/stores/gameStore';

const store = useGameStore();
const router = useRouter();
const route = useRoute();

const storyTitle = ref<HTMLElement | null>(null);
const saveModalMode = ref<'save' | 'load' | null>(null);
const saveNotice = ref<string | null>(null);
const announcement = ref('Accessible adventure mode loaded.');
const debugMode = ref(
  route.query.debug === '1' ||
    (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1') ||
    (typeof window !== 'undefined' && window.localStorage.getItem('chronicle-debug') === '1'),
);

const state = computed(() => store.state);
const node = computed(() => store.currentNode);
const choices = computed(() => store.evaluatedChoices);
const hasActiveCombat = computed(
  () => Boolean(state.value?.combat && state.value.combat.status === 'active'),
);

function focusCurrentScene(): void {
  void nextTick(() => storyTitle.value?.focus());
}

function setAnnouncement(message: string): void {
  announcement.value = message;
}

function openSaveModal(): void {
  saveNotice.value = null;
  saveModalMode.value = 'save';
}

function openLoadModal(): void {
  saveNotice.value = null;
  saveModalMode.value = 'load';
}

function handleSaveNew(slotName: string): void {
  const saved = store.saveToSlot(`slot-${Date.now()}`, slotName);
  if (saved) {
    saveNotice.value = `Saved ${saved.slotName}.`;
    setAnnouncement(`Save completed: ${saved.slotName}.`);
  }
  saveModalMode.value = null;
}

function handleOverwriteSave(slotId: string, slotName: string): void {
  const saved = store.saveToSlot(slotId, slotName);
  if (saved) {
    saveNotice.value = `Updated ${saved.slotName}.`;
    setAnnouncement(`Save updated: ${saved.slotName}.`);
  }
  saveModalMode.value = null;
}

function handleLoadSave(slotId: string): void {
  if (store.loadSave(slotId)) {
    saveModalMode.value = null;
    setAnnouncement(`Save loaded. Current scene: ${store.currentNode?.title ?? 'unknown'}.`);
    focusCurrentScene();
  }
}

function returnToMenu(): void {
  store.exitToMenu();
  router.push({ name: 'home' });
}

function switchToIllustratedMode(): void {
  router.push({ name: 'adventure', query: route.query });
}

function toggleDebugMode(): void {
  debugMode.value = !debugMode.value;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem('chronicle-debug', debugMode.value ? '1' : '0');
  }
}

function chooseOption(choiceId: string, available: boolean, label: string): void {
  if (!available) {
    setAnnouncement(`${label}. This choice is unavailable.`);
    return;
  }
  store.chooseOption(choiceId);
  setAnnouncement(`Choice selected: ${label}.`);
}

function resolveDiceCheck(): void {
  const roll = store.resolveDiceCheck();
  if (roll) {
    const outcome = state.value?.lastResolvedCheck?.outcomeLabel;
    setAnnouncement(
      outcome
        ? `Random result ${roll.value}. Outcome: ${outcome}.`
        : `Random result ${roll.value}. No outcome matched.`,
    );
  }
}

function resolveInteraction(resolution: Parameters<typeof store.resolveInteraction>[0]): void {
  if (store.resolveInteraction(resolution)) {
    setAnnouncement(state.value?.lastInteractionMessage ?? 'Interaction resolved.');
    focusCurrentScene();
  }
}

function fightRound(): void {
  store.fightRound();
  setAnnouncement(state.value?.eventLog.at(-1) ?? 'Combat round resolved.');
}

function evadeCombat(): void {
  store.evadeCombat();
  setAnnouncement(state.value?.eventLog.at(-1) ?? 'Evasion resolved.');
}

watch(
  () => state.value?.currentNodeId,
  (currentNodeId, previousNodeId) => {
    if (!currentNodeId || currentNodeId === previousNodeId) return;
    const title = node.value?.title ?? 'new scene';
    setAnnouncement(`New scene: ${title}.`);
    focusCurrentScene();
  },
);

onMounted(() => {
  focusCurrentScene();
});
</script>

<template>
  <main class="page-container accessible-adventure" aria-labelledby="accessible-page-title">
    <div v-if="!state || !node" class="panel stack-md">
      <h1 id="accessible-page-title">No Active Adventure</h1>
      <p>Start a new adventure or load a saved game from the menu.</p>
      <button type="button" class="btn btn-primary" @click="returnToMenu">Return to Menu</button>
    </div>

    <template v-else>
      <a class="skip-link" href="#accessible-story">Skip to story content</a>

      <header class="accessible-header">
        <div>
          <p class="eyebrow">Accessible reading mode</p>
          <h1 id="accessible-page-title">{{ state.adventure.title }}</h1>
          <p class="scene-context">Scene {{ node.title }}</p>
        </div>
        <nav aria-label="Adventure view options" class="accessible-actions">
          <button type="button" class="btn btn-sm" @click="switchToIllustratedMode">
            Illustrated mode
          </button>
          <button type="button" class="btn btn-sm" @click="openSaveModal">Save game</button>
          <button type="button" class="btn btn-sm btn-ghost" @click="returnToMenu">
            Menu
          </button>
        </nav>
      </header>

      <p class="sr-only" aria-live="polite" aria-atomic="true">{{ announcement }}</p>
      <p v-if="saveNotice" class="save-toast" role="status">{{ saveNotice }}</p>
      <p v-if="store.errorMessage" class="error-banner" role="alert">{{ store.errorMessage }}</p>

      <section class="accessible-status panel" aria-labelledby="character-status-title">
        <h2 id="character-status-title">Character status</h2>
        <dl class="status-list">
          <div><dt>Name</dt><dd>{{ state.character.name }}</dd></div>
          <div><dt>Rank</dt><dd>{{ state.character.rank }}</dd></div>
          <div><dt>Mode</dt><dd>{{ state.character.gameMode }}</dd></div>
          <div><dt>Combat Skill</dt><dd>{{ state.character.combatSkill.current }}</dd></div>
          <div><dt>Endurance</dt><dd>{{ state.character.endurance.current }} / {{ state.character.endurance.maximum }}</dd></div>
          <div><dt>Gold Crowns</dt><dd>{{ state.character.inventory.beltPouch.goldCrowns }}</dd></div>
          <div><dt>Meals</dt><dd>{{ state.character.inventory.meals }}</dd></div>
        </dl>
        <p>
          <strong>Disciplines:</strong>
          {{ state.character.disciplines.join(', ') }}
        </p>
      </section>

      <section id="accessible-story" class="accessible-story panel" aria-labelledby="scene-title">
        <h2
          id="scene-title"
          ref="storyTitle"
          tabindex="-1"
        >
          {{ node.title }}
        </h2>

        <div class="narrative" aria-label="Narrative">
          <p v-for="(paragraph, index) in node.text" :key="index">{{ paragraph }}</p>
        </div>

        <section v-if="node.illustrations?.length" class="accessible-illustrations" aria-labelledby="illustrations-title">
          <h3 id="illustrations-title">Illustration descriptions</h3>
          <ul>
            <li v-for="illustration in node.illustrations" :key="illustration.asset">
              {{ illustration.alt || illustration.contentName || illustration.name }}
            </li>
          </ul>
        </section>

        <InteractionRenderer
          v-if="state.activeInteraction"
          :interaction="state.activeInteraction"
          :options="store.evaluatedInteractionOptions"
          :character="state.character"
          :item-catalog="state.adventure.items"
          :confirmation="state.lastInteractionMessage"
          @resolve="resolveInteraction"
        />

        <section
          v-if="node.diceCheck && state.character.status === 'alive' && !state.activeInteraction"
          class="accessible-action"
          aria-labelledby="random-check-title"
        >
          <h3 id="random-check-title">Random check</h3>
          <p>{{ node.diceCheck.prompt }}</p>
          <button type="button" class="btn btn-primary" @click="resolveDiceCheck">
            {{ node.diceCheck.rollType === 'die' ? 'Roll die from 1 to 6' : 'Choose random number from 0 to 9' }}
          </button>
        </section>

        <section v-if="state.lastResolvedCheck" class="accessible-outcome" aria-live="polite" aria-labelledby="outcome-title">
          <h3 id="outcome-title">Random outcome</h3>
          <p>Number obtained: <strong>{{ state.lastResolvedCheck.roll.value }}</strong>.</p>
          <p v-if="state.lastResolvedCheck.outcomeLabel">{{ state.lastResolvedCheck.outcomeLabel }}</p>
          <p v-else>No outcome matched this number.</p>
        </section>

        <CombatPanel
          v-if="hasActiveCombat && !state.activeInteraction"
          :combat="state.combat!"
          :character="state.character"
          @fight-round="fightRound"
          @evade="evadeCombat"
        />

        <section
          v-if="state.character.status === 'alive' && !state.activeInteraction && !hasActiveCombat && choices.length"
          class="accessible-choices"
          aria-labelledby="choices-title"
        >
          <h3 id="choices-title">Choices</h3>
          <ol>
            <li v-for="entry in choices" :key="entry.choice.id">
              <button
                type="button"
                class="btn choice-btn"
                :class="{ 'choice-btn-disabled': !entry.available }"
                :aria-disabled="!entry.available"
                :aria-describedby="!entry.available ? `accessible-choice-hint-${entry.choice.id}` : undefined"
                @click="chooseOption(entry.choice.id, entry.available, entry.choice.label)"
              >
                {{ entry.choice.label }}
              </button>
              <span
                v-if="!entry.available"
                :id="`accessible-choice-hint-${entry.choice.id}`"
                class="choice-reason"
              >
                Unavailable: {{ entry.disabledReason }}
              </span>
            </li>
          </ol>
        </section>

        <section v-if="state.character.status === 'completed'" class="accessible-ending" aria-live="polite">
          <h3>Adventure completed</h3>
          <p>{{ state.character.name }} completed {{ state.adventure.title }}.</p>
          <button type="button" class="btn btn-primary" @click="returnToMenu">Return to Menu</button>
        </section>

        <section v-if="state.character.status === 'dead'" class="accessible-ending" aria-live="assertive">
          <h3>Adventure ended</h3>
          <p v-if="state.character.gameMode === 'hard'">This character has permanently died in Hard mode.</p>
          <p v-else>You may reload a saved checkpoint in Standard mode.</p>
          <button v-if="state.character.gameMode === 'standard'" type="button" class="btn btn-primary" @click="openLoadModal">
            Reload saved game
          </button>
          <button type="button" class="btn" @click="returnToMenu">Return to Menu</button>
        </section>
      </section>

      <section class="accessible-tools panel" aria-labelledby="tools-title">
        <h2 id="tools-title">Adventure tools</h2>
        <div class="accessible-tool-actions">
          <button type="button" class="btn" :disabled="!store.canGoBack" @click="store.goBack(); setAnnouncement('Returned to the previous choice.'); focusCurrentScene()">
            Previous choice
          </button>
          <button type="button" class="btn" @click="openLoadModal">Load game</button>
          <button type="button" class="btn" @click="toggleDebugMode">
            {{ debugMode ? 'Disable debug mode' : 'Enable debug mode' }}
          </button>
        </div>
        <p v-if="debugMode" class="debug-details">
          Debug node identifier: <code>{{ node.id }}</code>
          <span v-if="node.sourceReference"> · Source reference: <code>{{ node.sourceReference }}</code></span>
        </p>
      </section>

      <SaveLoadModal
        v-if="saveModalMode"
        :mode="saveModalMode"
        :saves="store.saves"
        :can-save-current="!(state.character.gameMode === 'hard' && state.character.status === 'dead')"
        :can-restore="store.canRestoreSave"
        @close="saveModalMode = null"
        @save-new="handleSaveNew"
        @overwrite-save="handleOverwriteSave"
        @load-save="handleLoadSave"
        @delete-save="store.deleteSave"
      />
    </template>
  </main>
</template>

<style scoped>
.accessible-adventure {
  max-width: 860px;
}

.accessible-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1rem;
}

.accessible-header h1 {
  margin-bottom: 0.25rem;
  font-family: var(--font-story);
}

.eyebrow {
  margin: 0;
  color: var(--accent-gold);
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.scene-context {
  margin: 0;
  color: var(--text-secondary);
}

.accessible-actions,
.accessible-tool-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.accessible-status h2,
.accessible-tools h2 {
  font-size: 1rem;
}

.status-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(9rem, 1fr));
  gap: 0.65rem 1rem;
  margin: 0 0 0.8rem;
}

.status-list div {
  border-bottom: 1px solid var(--border-subtle);
  padding-bottom: 0.35rem;
}

.status-list dt {
  color: var(--text-muted);
  font-size: 0.8rem;
}

.status-list dd {
  margin: 0;
  font-weight: 700;
}

.accessible-story {
  scroll-margin-top: 1rem;
}

.accessible-story:focus {
  outline: none;
}

.accessible-story > h2 {
  font-family: var(--font-story);
  font-size: clamp(1.45rem, 4vw, 2rem);
}

.accessible-story > h2:focus-visible {
  outline: 3px solid var(--accent-gold-hover);
  outline-offset: 5px;
}

.narrative {
  max-width: 72ch;
  font-family: var(--font-story);
  font-size: 1.15rem;
  line-height: 1.8;
}

.accessible-illustrations,
.accessible-action,
.accessible-outcome,
.accessible-choices,
.accessible-ending {
  margin-top: 1.25rem;
  padding-top: 1rem;
  border-top: 1px solid var(--border-subtle);
}

.accessible-illustrations h3,
.accessible-action h3,
.accessible-outcome h3,
.accessible-choices h3,
.accessible-ending h3 {
  margin-bottom: 0.5rem;
  color: var(--accent-gold);
}

.accessible-choices ol {
  display: grid;
  gap: 0.8rem;
  margin: 0;
  padding-left: 1.5rem;
}

.accessible-choices li {
  padding-left: 0.35rem;
}

.choice-btn {
  width: 100%;
  justify-content: flex-start;
  text-align: left;
}

.choice-btn-disabled {
  opacity: 0.62;
  border-style: dashed;
}

.choice-reason {
  display: block;
  margin-top: 0.3rem;
  color: var(--text-secondary);
  font-size: 0.9rem;
}

.debug-details {
  margin: 0.8rem 0 0;
  color: var(--text-secondary);
}

code {
  color: var(--accent-gold);
}

@media (max-width: 640px) {
  .accessible-header {
    flex-direction: column;
  }

  .accessible-actions {
    width: 100%;
  }

  .accessible-actions .btn {
    flex: 1 1 auto;
  }
}
</style>
