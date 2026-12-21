<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import CharacterSummaryBar from '@/components/CharacterSummaryBar.vue';
import CombatPanel from '@/components/CombatPanel.vue';
import DicePanel from '@/components/DicePanel.vue';
import IllustrationPlaceholder from '@/components/IllustrationPlaceholder.vue';
import InteractionRenderer from '@/components/InteractionRenderer.vue';
import InventoryPanel from '@/components/InventoryPanel.vue';
import SaveLoadModal from '@/components/SaveLoadModal.vue';
import { getRuleProfile } from '@/rules/profiles';
import { useGameStore } from '@/stores/gameStore';

const store = useGameStore();
const router = useRouter();
const route = useRoute();

const saveModalMode = ref<'save' | 'load' | null>(null);
const saveNotice = ref<string | null>(null);
const debugMode = ref(
  route.query.debug === '1' ||
    (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('debug') === '1') ||
    (typeof window !== 'undefined' && window.localStorage.getItem('chronicle-debug') === '1'),
);

const state = computed(() => store.state);
const node = computed(() => store.currentNode);
const ruleProfile = computed(() => {
  try {
    return getRuleProfile(state.value?.adventure.ruleProfileId ?? state.value?.character.ruleProfileId ?? 'lone-wolf-kai');
  } catch {
    return getRuleProfile('lone-wolf-kai');
  }
});

function openSaveModal() {
  saveNotice.value = null;
  saveModalMode.value = 'save';
}

function openLoadModal() {
  saveNotice.value = null;
  saveModalMode.value = 'load';
}

function handleSaveNew(slotName: string) {
  const slotId = `slot-${Date.now()}`;
  const saved = store.saveToSlot(slotId, slotName);
  if (saved) {
    saveNotice.value = `Saved "${saved.slotName}" at ${new Date(saved.updatedAt).toLocaleTimeString()}.`;
  }
  saveModalMode.value = null;
}

function handleOverwriteSave(slotId: string, slotName: string) {
  const saved = store.saveToSlot(slotId, slotName);
  if (saved) {
    saveNotice.value = `Updated "${saved.slotName}" at ${new Date(saved.updatedAt).toLocaleTimeString()}.`;
  }
  saveModalMode.value = null;
}

function handleLoadSave(slotId: string) {
  if (store.loadSave(slotId)) {
    saveModalMode.value = null;
  }
}

function returnToMenu() {
  store.exitToMenu();
  router.push({ name: 'home' });
}

function toggleDebugMode() {
  debugMode.value = !debugMode.value;
  if (typeof window !== 'undefined') {
    window.localStorage.setItem('chronicle-debug', debugMode.value ? '1' : '0');
  }
}
</script>

<template>
  <main class="page-container stack-md pixel-adventure">
    <div v-if="!state || !node" class="panel stack-md">
      <h2>No Active Adventure</h2>
      <p class="muted-text">Start a new adventure or load a saved game from the menu.</p>
      <div>
        <button type="button" class="btn btn-primary" @click="returnToMenu">
          Return to Menu
        </button>
      </div>
    </div>

    <template v-else>
      <a class="skip-link" href="#story-content">Skip to story content</a>

      <div class="adventure-topbar">
        <div>
          <div class="adventure-book-meta">
            <span class="book-ribbon">{{ ruleProfile.name }}</span>
            <span class="small-text">
              {{ state.adventure.series ?? 'lone-wolf' }}
              <span v-if="state.adventure.bookNumber"> · Book {{ state.adventure.bookNumber }}</span>
            </span>
          </div>
          <span class="small-text">{{ state.adventure.title }}</span>
          <h1 class="section-heading">{{ node.title }}</h1>
        </div>
        <Teleport to="#adventure-menu-actions">
          <button
            type="button"
            class="btn btn-sm"
            :disabled="!store.canGoBack"
            @click="store.goBack()"
          >
            Back
          </button>
          <button
            v-if="debugMode"
            type="button"
            class="btn btn-sm btn-debug"
            :disabled="!store.canGoBack"
            @click="store.goBack()"
          >
            Previous choice
          </button>
          <button
            type="button"
            class="btn btn-sm"
            :disabled="state.character.gameMode === 'hard' && state.character.status === 'dead'"
            @click="openSaveModal"
          >
            Save Game
          </button>
          <button type="button" class="btn btn-sm btn-ghost" @click="returnToMenu">
            Return to Menu
          </button>
          <button type="button" class="btn btn-sm btn-ghost" @click="toggleDebugMode">
            {{ debugMode ? 'Disable debug mode' : 'Enable debug mode' }}
          </button>
        </Teleport>
      </div>

      <section v-if="debugMode" class="debug-toolbar" aria-label="Debug tools">
        <div>
          <strong>Debug mode</strong>
          <span class="small-text">Node: {{ node.id }}</span>
          <span v-if="node.sourceReference" class="small-text">Reference: {{ node.sourceReference }}</span>
        </div>
      </section>

      <p v-if="saveNotice" class="save-toast" role="status">{{ saveNotice }}</p>
      <p v-if="store.errorMessage" class="error-banner" role="alert">{{ store.errorMessage }}</p>

      <div class="adventure-layout">
        <div class="story-column stack-md">
          <article id="story-content" tabindex="-1" class="panel stack-md story-page" aria-labelledby="story-title">
            <IllustrationPlaceholder
              :illustrations="node.illustrations"
              :adventure-id="state.adventure.id"
            />

            <div v-if="!node.illustrations?.length" class="pixel-scene" aria-hidden="true">
              <span class="pixel-scene-moon">✦</span>
            </div>

            <section
              v-if="state.lastResolvedCheck"
              class="dice-outcome-card"
              aria-live="polite"
              aria-label="Random outcome"
            >
              <div class="dice-outcome-roll">
                <span class="small-text">{{ state.lastResolvedCheck.prompt }}</span>
                <strong>{{ state.lastResolvedCheck.roll.value }}</strong>
              </div>
              <div>
                <h2>Outcome</h2>
                <p v-if="state.lastResolvedCheck.outcomeLabel">
                  {{ state.lastResolvedCheck.outcomeLabel }}
                </p>
                <p v-else>No outcome matched this number.</p>
                <span v-if="state.lastResolvedCheck.outcomeMin !== undefined" class="small-text">
                  Range {{ state.lastResolvedCheck.outcomeMin }}–{{ state.lastResolvedCheck.outcomeMax }}
                  · Continued to {{ state.lastResolvedCheck.targetNodeId }}
                </span>
              </div>
            </section>

            <div class="story-prose">
              <h2 id="story-title" class="sr-only">{{ node.title }}</h2>
              <p v-for="(para, index) in node.text" :key="index">
                {{ para }}
              </p>
            </div>

            <section class="event-stack" aria-label="Adventure resolution">
              <InteractionRenderer
                v-if="state.activeInteraction"
                :interaction="state.activeInteraction"
                :options="store.evaluatedInteractionOptions"
                :character="state.character"
                :item-catalog="state.adventure.items"
                :confirmation="state.lastInteractionMessage"
                @resolve="store.resolveInteraction"
              />
              <p
                v-else-if="state.lastInteractionMessage"
                class="interaction-complete"
                role="status"
              >
                {{ state.lastInteractionMessage }}
              </p>

              <!-- Interactive Random Table / Dice Check -->
              <div
                v-if="
                  node.diceCheck &&
                  state.character.status === 'alive' &&
                  !state.activeInteraction
                "
                class="dice-check-box"
              >
                <p style="margin-bottom: 0.65rem">
                  <strong>{{ node.diceCheck.prompt }}</strong>
                </p>
                <button
                  type="button"
                  class="btn btn-primary btn-block"
                  @click="store.resolveDiceCheck()"
                >
                  {{
                    node.diceCheck.rollType === 'die'
                      ? 'Roll Die (1–6)'
                      : 'Pick Random Number (0–9)'
                  }}
                </button>
              </div>

              <!-- Combat Encounter -->
              <CombatPanel
                v-if="
                  state.combat &&
                  state.combat.status === 'active' &&
                  !state.activeInteraction
                "
                :combat="state.combat"
                :character="state.character"
                @fight-round="store.fightRound($event)"
                @evade="store.evadeCombat()"
              />
            </section>

            <!-- Branching Choices -->
            <div
              v-if="
                state.character.status === 'alive' &&
                !state.activeInteraction &&
                !(state.combat && state.combat.status === 'active') &&
                store.evaluatedChoices.length > 0
              "
              class="choices-list"
              aria-label="Available choices"
            >
              <button
                v-for="entry in store.evaluatedChoices"
                :key="entry.choice.id"
                type="button"
                class="btn choice-btn"
                :disabled="!entry.available"
                :aria-describedby="!entry.available ? `choice-hint-${entry.choice.id}` : undefined"
                :title="!entry.available ? entry.disabledReason : undefined"
                @click="store.chooseOption(entry.choice.id)"
              >
                <span class="choice-label">{{ entry.choice.label }}</span>
                <span
                  v-if="!entry.available"
                  :id="`choice-hint-${entry.choice.id}`"
                  class="choice-hint"
                >
                  {{ entry.disabledReason }}
                </span>
              </button>
            </div>

            <!-- Adventure Completed / Victory -->
            <div
              v-if="state.character.status === 'completed'"
              class="ending-box ending-victory"
            >
              <h3>Adventure Completed!</h3>
              <p style="margin-bottom: 0.5rem">
                {{ state.character.name }} completed <strong>{{ state.adventure.title }}</strong>
                and attained the rank of <strong>{{ state.character.rank }}</strong>.
              </p>
              <p class="small-text" style="margin-bottom: 0.85rem">
                Additional Kai Disciplines unlocked for the next adventure:
                <strong>{{ state.character.progression.additionalDisciplinesAvailable }}</strong>
              </p>
              <div class="row-wrap">
                <button type="button" class="btn btn-primary" @click="returnToMenu">
                  Return to Menu (Carry Hero Forward)
                </button>
              </div>
            </div>

            <!-- Death State -->
            <div v-if="state.character.status === 'dead'" class="ending-box ending-death">
              <h3>
                {{
                  state.character.gameMode === 'hard'
                    ? 'Permanent Death (Hard Mode)'
                    : 'You Have Fallen'
                }}
              </h3>
              <p v-if="state.character.gameMode === 'hard'" style="margin-bottom: 0.85rem">
                {{ state.character.name }} has perished in Hard mode. This character is permanently
                dead and previous saves for this character are disabled.
              </p>
              <p v-else style="margin-bottom: 0.85rem">
                {{ state.character.name }}'s journey ended here. In Standard mode you may reload a
                saved checkpoint.
              </p>
              <div class="row-wrap">
                <button
                  v-if="state.character.gameMode === 'standard'"
                  type="button"
                  class="btn btn-primary"
                  @click="openLoadModal"
                >
                  Reload Saved Game
                </button>
                <button type="button" class="btn" @click="returnToMenu">
                  Return to Menu
                </button>
              </div>
            </div>
          </article>
        </div>

        <aside class="utility-column" aria-label="Adventure utilities">
          <details class="utility-drawer">
            <summary>
              <span class="utility-icon" aria-hidden="true"></span>
              <span>Action Chart & Tools</span>
              <span class="utility-drawer-hint">Inventory · dice · log</span>
            </summary>

            <div class="utility-stack stack-md">
              <InventoryPanel
                :character="state.character"
                :item-catalog="state.adventure.items"
                :disabled="state.character.status !== 'alive' || !!state.activeInteraction"
                @equip-item="store.equipItem"
                @unequip-item="store.unequipItem"
                @remove-item="store.removeItem"
                @transfer-to-special="store.transferItemToSpecial"
                @drink-potion="store.consumePotion"
                @eat-meal="store.consumeMeal"
              />

              <DicePanel
                v-if="!state.activeInteraction"
                :history="store.diceHistory"
                :last-roll="state.lastRoll"
                @roll-die="store.rollManualDie()"
                @roll-table="store.rollManualTable()"
              />

              <section v-if="state.eventLog.length" class="panel chronicle-log">
                <div class="panel-header">
                  <h3 class="panel-title">Chronicle Log</h3>
                </div>
                <ul class="event-log-list">
                  <li
                    v-for="(entry, idx) in [...state.eventLog].reverse().slice(0, 8)"
                    :key="idx"
                    class="small-text"
                  >
                    {{ entry }}
                  </li>
                </ul>
              </section>
            </div>
          </details>
        </aside>
      </div>

      <CharacterSummaryBar :character="state.character" />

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
.pixel-adventure {
  max-width: 1160px;
  color: #eee8d7;
  font-family: system-ui, sans-serif;
}

.pixel-adventure .adventure-topbar {
  padding: 1rem;
  border: 2px solid #8baa96;
  background: #142326;
  box-shadow: inset 0 0 0 3px #090a10, 4px 4px 0 #07080d;
}

.pixel-adventure .section-heading {
  margin-top: .25rem;
  color: #fff3d9;
  font-family: Georgia, serif;
  font-size: clamp(1.35rem, 5vw, 2rem);
}

.pixel-adventure .book-ribbon {
  border-radius: 0;
  background: #193433;
  color: #d7efdc;
}

.pixel-adventure .story-page {
  gap: 1rem;
  padding: clamp(.85rem, 3vw, 1.5rem);
  border: 3px double #8baa96;
  border-radius: 0;
  outline: 2px solid #38594e;
  outline-offset: -8px;
  background: #132320;
  color: #f4eddd;
  box-shadow: 5px 5px 0 #07080d;
}

.pixel-scene {
  position: relative;
  display: grid;
  min-height: clamp(12rem, 38vw, 23rem);
  place-items: center;
  overflow: hidden;
  border: 0;
  background: #101d1a url('../assets/pixel-ui/green-scene-frame.png') center / 100% 100% no-repeat;
  image-rendering: pixelated;
}

.pixel-scene-moon { color: #ccebd4; font-size: 4rem; text-shadow: 0 0 24px #91d6aa; }
.pixel-adventure .story-page .story-prose {
  position: relative;
  padding: 3.5rem clamp(1.4rem, 5vw, 3rem);
  border-left: 4px double #6f927c;
  border-right: 4px double #6f927c;
  background: #0b201a;
  color: #f5efdf;
  font-family: Georgia, serif;
  font-size: clamp(1.05rem, 2vw, 1.2rem);
  line-height: 1.7;
}
.pixel-adventure .story-page .story-prose::before,
.pixel-adventure .story-page .story-prose::after {
  content: '';
  position: absolute;
  left: -4px;
  right: -4px;
  height: 45px;
  background-image: url('../assets/pixel-ui/green-story-panel.png');
  background-size: 100% auto;
  background-repeat: no-repeat;
  pointer-events: none;
}
.pixel-adventure .story-page .story-prose::before { top: 0; background-position: center top; }
.pixel-adventure .story-page .story-prose::after { bottom: 0; background-position: center bottom; }

.pixel-adventure .event-stack {
  border: 1px solid #648c7c;
  border-radius: 0;
  background: #101f1b;
}

.pixel-adventure .story-page .choice-btn {
  min-height: 52px;
  border: 2px solid #7aab9e;
  border-radius: 0;
  background: #193433;
  color: #fff4e3;
  box-shadow: inset 0 0 0 2px #151927, 3px 3px 0 #080910;
  font-family: system-ui, sans-serif;
  font-size: 1rem;
}

.pixel-adventure .story-page .choice-btn:hover:not(:disabled) {
  background: #285348;
  border-color: #c3f5d0;
}

.pixel-adventure .story-page .choice-btn:disabled { color: #b7b9b9; opacity: .7; }
.pixel-adventure .story-page .choice-hint { color: #e0d9c4; }
.pixel-adventure .story-page .dice-check-box {
  border-color: #71947b;
  background: #17352a;
  color: #f0f7ea;
}
.pixel-adventure .story-page .ending-box { color: #f0f7ea; }
.pixel-adventure .dice-outcome-card {
  border-color: #71947b;
  background: #19372b;
}
.pixel-adventure .dice-outcome-card h2,
.pixel-adventure .dice-outcome-card p,
.pixel-adventure .dice-outcome-card .small-text { color: #f0f7ea; }
.pixel-adventure .dice-outcome-roll {
  border-color: #91b99a;
  background: #10261c;
  color: #f0f7ea;
}

@media (max-width: 640px) {
  .pixel-adventure .adventure-topbar { align-items: stretch; }
  .pixel-adventure .topbar-actions { display: grid; width: 100%; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pixel-adventure .topbar-actions .btn { min-width: 0; min-height: 48px; }
}
.skip-link {
  position: absolute;
  left: -9999px;
  top: 0.5rem;
  z-index: 20;
  padding: 0.75rem 1rem;
  background: #f3e5c7;
  color: #24180f;
  border-radius: var(--radius-sm);
}

.skip-link:focus { left: 0.75rem; }

.debug-toolbar,
.debug-toggle {
  border: 1px solid rgba(212, 168, 79, 0.55);
  background: rgba(57, 37, 22, 0.72);
  color: var(--text-primary);
}

.debug-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.65rem 0.8rem;
  border-radius: var(--radius-sm);
}

.debug-toolbar > div {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  align-items: baseline;
}

.debug-toggle {
  align-self: flex-end;
  border-radius: var(--radius-sm);
  padding: 0.35rem 0.6rem;
  font-size: 0.75rem;
  cursor: pointer;
}

.btn-debug {
  border-color: #b94f4f;
  background: rgba(145, 44, 44, 0.28);
  color: #f3caca;
}

.dice-outcome-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 0.9rem;
  padding: 0.85rem;
  border: 2px solid #6f4b2d;
  border-radius: var(--radius-sm);
  background: linear-gradient(135deg, rgba(247, 225, 175, 0.45), rgba(122, 79, 39, 0.3));
}

.dice-outcome-card h2 {
  margin-bottom: 0.2rem;
  font-family: var(--font-story);
  font-size: 1.05rem;
  color: #38281b;
}

.dice-outcome-card p,
.dice-outcome-card .small-text { color: #38281b; }

.dice-outcome-roll {
  display: grid;
  min-width: 4.5rem;
  min-height: 4.5rem;
  place-items: center;
  padding: 0.45rem;
  border: 2px double #6f4b2d;
  background: rgba(255, 242, 207, 0.48);
  color: #38281b;
  text-align: center;
}

.dice-outcome-roll strong {
  font-family: var(--font-mono);
  font-size: 2rem;
  line-height: 1;
}
.story-page {
  border: 3px double #6f4b2d;
  outline: 1px solid rgba(208, 164, 92, 0.3);
  outline-offset: -7px;
  background:
    repeating-linear-gradient(90deg, rgba(76, 48, 26, 0.025) 0 2px, transparent 2px 6px),
    linear-gradient(180deg, #d6bd93, #b99a6b);
  color: #38281b;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.34), inset 0 0 0 3px rgba(83, 49, 26, 0.1);
  background-image:
    repeating-linear-gradient(90deg, rgba(76, 48, 26, 0.025) 0 2px, transparent 2px 6px),
    linear-gradient(180deg, #d6bd93, #b99a6b);
}

.story-page .story-prose {
  color: #38281b;
}

.story-page .choices-list {
  border-top-color: rgba(111, 75, 45, 0.65);
}

.story-page .choice-btn {
  border: 3px double #6f4b2d;
  border-radius: 4px;
  background:
    repeating-linear-gradient(0deg, rgba(69, 43, 24, 0.025) 0 1px, transparent 1px 4px),
    linear-gradient(180deg, #d1b58a, #a9865b);
  color: #332419;
  box-shadow: inset 0 0 0 2px rgba(83, 49, 26, 0.08);
}

.story-page .choice-btn:hover:not(:disabled) {
  filter: brightness(1.08);
  border-color: #e0b75f;
  background:
    repeating-linear-gradient(0deg, rgba(69, 43, 24, 0.025) 0 1px, transparent 1px 4px),
    linear-gradient(180deg, #dec493, #ba9666);
}

.story-page .choice-btn:disabled {
  color: #705b42;
  opacity: 0.62;
}

.story-page .choice-hint {
  color: #694f35;
}

.story-page .dice-check-box {
  border-color: #76512e;
  border-radius: 4px;
  background: rgba(249, 234, 205, 0.34);
  color: #38281b;
}

.story-page .ending-box {
  color: #38281b;
}

.interaction-complete {
  margin: 0;
  padding: 0.7rem 0.85rem;
  border: 1px solid #5f7650;
  background: rgba(235, 239, 211, 0.65);
  color: #35432d;
}

.adventure-topbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: flex-end;
  gap: 0.75rem;
}

.adventure-book-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  margin-bottom: 0.25rem;
}

.book-ribbon {
  display: inline-flex;
  align-items: center;
  min-height: 1.55rem;
  padding: 0.18rem 0.55rem;
  border: 1px solid rgba(208, 164, 92, 0.7);
  border-radius: 0.15rem;
  background: linear-gradient(135deg, #6d211f, #3e1516);
  color: #f3d996;
  font-family: var(--font-story);
  font-size: 0.78rem;
  letter-spacing: 0.04em;
}

.event-stack {
  display: grid;
  gap: 0.75rem;
  padding: 0.75rem;
  border: 1px solid rgba(111, 75, 45, 0.5);
  border-radius: 0.3rem;
  background: rgba(67, 42, 24, 0.08);
}
.event-stack:empty { display: none; }

.section-heading {
  font-family: var(--font-story);
  font-size: clamp(1.35rem, 3vw, 1.85rem);
  margin: 0;
}

.topbar-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.adventure-layout {
  display: grid;
  grid-template-columns: 1fr;
  gap: 1rem;
  align-items: start;
}

.utility-column {
  min-width: 0;
}

.utility-drawer {
  border: 1px solid #73977e;
  outline: 1px solid rgba(154, 207, 165, 0.25);
  outline-offset: -5px;
  border-radius: var(--radius-md);
  background: linear-gradient(145deg, var(--bg-surface), #0a1912);
  box-shadow: var(--shadow-card);
}

.utility-drawer > summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 3.25rem;
  padding: 0.8rem 1rem;
  cursor: pointer;
  list-style: none;
  color: var(--accent-gold);
  font-family: var(--font-story);
  font-weight: 700;
}

.utility-icon {
  display: inline-block;
  flex: 0 0 48px;
  width: 48px;
  height: 48px;
  background: url('../assets/pixel-ui/backpack-icon.png') center / contain no-repeat;
  image-rendering: pixelated;
}

.utility-drawer > summary::-webkit-details-marker {
  display: none;
}

.utility-drawer > summary::after {
  content: '+';
  font-family: var(--font-ui);
  font-size: 1.25rem;
  color: var(--text-secondary);
}

.utility-drawer[open] > summary::after {
  content: '−';
}

.utility-drawer-hint {
  color: var(--text-muted);
  font-family: var(--font-ui);
  font-size: 0.72rem;
  font-weight: 500;
}

.utility-stack {
  padding: 0 0.75rem 0.75rem;
}

@media (min-width: 860px) {
  .adventure-layout {
    grid-template-columns: minmax(0, 1.55fr) minmax(300px, 1fr);
    gap: 1.35rem;
  }
}

.choices-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border-subtle);
}

.choice-btn {
  width: 100%;
  justify-content: space-between;
  text-align: left;
  padding: 0.85rem 1rem;
  background: var(--bg-elevated);
  border-color: var(--border-accent);
}

.choice-label {
  flex: 1;
}

.choice-hint {
  font-size: 0.78rem;
  color: var(--text-muted);
  margin-left: 0.5rem;
}

.dice-check-box {
  padding: 0.9rem;
  border-radius: var(--radius-md);
  background: var(--bg-elevated);
  border: 1px solid var(--border-accent);
}

.ending-box {
  padding: 1rem;
  border-radius: var(--radius-md);
  border: 1px solid;
}

.ending-victory {
  border-color: var(--accent-emerald);
  background: var(--accent-emerald-bg);
}

.ending-death {
  border-color: var(--accent-crimson);
  background: var(--accent-crimson-bg);
}

.save-toast {
  margin: 0;
  padding: 0.6rem 0.85rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--accent-emerald);
  background: var(--accent-emerald-bg);
  color: #b2ebd0;
}

.error-banner {
  margin: 0;
  padding: 0.6rem 0.85rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--accent-crimson);
  background: var(--accent-crimson-bg);
  color: #f6c7c7;
}

.event-log-list {
  margin: 0;
  padding-left: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

@media (max-width: 480px) {
  .debug-toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .dice-outcome-card {
    grid-template-columns: 1fr;
  }

  .dice-outcome-roll {
    grid-template-columns: 1fr auto;
    min-height: 0;
  }
}
</style>
