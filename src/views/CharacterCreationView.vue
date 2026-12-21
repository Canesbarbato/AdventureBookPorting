<script setup lang="ts">
import AssetIcon from '@/components/AssetIcon.vue';
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  BOOK1_DISCIPLINES,
  BOOK1_ITEMS,
  REQUIRED_BOOK1_DISCIPLINES,
  STARTING_EQUIPMENT_TABLE,
  WEAPONSKILL_TABLE,
} from '@/data/book1Rules';
import { createBook1Character } from '@/engine/characterCreation';
import { DiceService } from '@/services/dice';
import { useGameStore } from '@/stores/gameStore';
import type { GameMode } from '@/types/game';

const store = useGameStore();
const router = useRouter();
const creationDice = new DiceService();

const adventure = computed(() => store.selectedAdventure);

const characterName = ref('Lone Wolf');
const gameMode = ref<GameMode>('standard');

const combatRoll = ref<number | null>(null);
const enduranceRoll = ref<number | null>(null);
const goldRoll = ref<number | null>(null);
const bonusEquipRoll = ref<number | null>(null);
const weaponSkillRoll = ref<number | null>(null);
type RollTarget = 'combat' | 'endurance' | 'gold' | 'equipment' | 'weaponskill' | 'all';
type IndividualRollTarget = Exclude<RollTarget, 'all'>;

const rollTableNumbers = Array.from({ length: 10 }, (_, number) => number);
const rollTargetNames: Record<IndividualRollTarget, string> = {
  combat: 'Combat Skill',
  endurance: 'Endurance',
  gold: 'Gold Crowns',
  equipment: 'Additional Equipment',
  weaponskill: 'Weaponskill Mastery',
};
const rollingTarget = ref<IndividualRollTarget | null>(null);
const highlightedRollNumber = ref<number | null>(null);
const rollSelectionComplete = ref(false);
const isRolling = computed(() => rollingTarget.value !== null);

const selectedDisciplines = ref<string[]>([
  'camouflage',
  'hunting',
  'sixth-sense',
  'healing',
  'mindblast',
]);

const selectedWeaponSkillId = computed(() =>
  weaponSkillRoll.value === null ? null : (WEAPONSKILL_TABLE[weaponSkillRoll.value] ?? 'axe'),
);
const firstRollNoticeOpen = ref(false);
const pendingReroll = ref<RollTarget | null>(null);

const hasWeaponskill = computed(() =>
  selectedDisciplines.value.includes('weaponskill'),
);

const canBegin = computed(
  () =>
    selectedDisciplines.value.length === REQUIRED_BOOK1_DISCIPLINES &&
    combatRoll.value !== null &&
    enduranceRoll.value !== null &&
    goldRoll.value !== null &&
    bonusEquipRoll.value !== null &&
    (!hasWeaponskill.value || weaponSkillRoll.value !== null) &&
    !isRolling.value,
);

const bonusItemPreview = computed(
  () =>
    bonusEquipRoll.value === null
      ? undefined
      : STARTING_EQUIPMENT_TABLE[bonusEquipRoll.value],
);

const previewCharacter = computed(() => {
  if (
    !canBegin.value ||
    combatRoll.value === null ||
    enduranceRoll.value === null ||
    goldRoll.value === null ||
    bonusEquipRoll.value === null ||
    (hasWeaponskill.value && selectedWeaponSkillId.value === null)
  ) {
    return null;
  }
  return createBook1Character({
    name: characterName.value,
    gameMode: gameMode.value,
    disciplines: selectedDisciplines.value,
    combatSkillBase: 10 + combatRoll.value,
    enduranceMax: 20 + enduranceRoll.value,
    startingGold: goldRoll.value,
    bonusEquipmentRoll: bonusEquipRoll.value,
    weaponSkillWeaponId: hasWeaponskill.value
      ? (selectedWeaponSkillId.value ?? undefined)
      : undefined,
    itemCatalog: adventure.value?.items,
  });
});

function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
}

async function rollValue(target: IndividualRollTarget) {
  const result = creationDice.rollRandomTable(0, 9, rollTargetNames[target]).value;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  rollingTarget.value = target;
  rollSelectionComplete.value = false;
  highlightedRollNumber.value = 0;

  if (!reduceMotion) {
    for (const [index, number] of rollTableNumbers.entries()) {
      highlightedRollNumber.value = number;
      await wait(35 + index * 8);
    }
  }

  highlightedRollNumber.value = result;
  rollSelectionComplete.value = true;
  if (!reduceMotion) await wait(180);

  switch (target) {
    case 'combat':
      combatRoll.value = result;
      break;
    case 'endurance':
      enduranceRoll.value = result;
      break;
    case 'gold':
      goldRoll.value = result;
      break;
    case 'equipment':
      bonusEquipRoll.value = result;
      break;
    case 'weaponskill':
      weaponSkillRoll.value = result;
      break;
  }

  rollingTarget.value = null;
  highlightedRollNumber.value = null;
  rollSelectionComplete.value = false;
}

function valueFor(target: IndividualRollTarget): number | null {
  switch (target) {
    case 'combat':
      return combatRoll.value;
    case 'endurance':
      return enduranceRoll.value;
    case 'gold':
      return goldRoll.value;
    case 'equipment':
      return bonusEquipRoll.value;
    case 'weaponskill':
      return weaponSkillRoll.value;
  }
}

function activeRollTargets(): IndividualRollTarget[] {
  return [
    'combat',
    'endurance',
    'gold',
    'equipment',
    ...(hasWeaponskill.value ? ['weaponskill' as const] : []),
  ];
}

async function requestRoll(target: RollTarget) {
  if (isRolling.value) return;

  if (target === 'all') {
    const targets = activeRollTargets();
    const missingTargets = targets.filter((item) => valueFor(item) === null);
    if (missingTargets.length > 0) {
      for (const item of missingTargets) await rollValue(item);
      return;
    }
  } else if (valueFor(target) === null) {
    await rollValue(target);
    return;
  }

  pendingReroll.value = target;
  firstRollNoticeOpen.value = true;
}

async function confirmReroll() {
  const target = pendingReroll.value;
  dismissRerollNotice();

  if (target === 'all') {
    for (const item of activeRollTargets()) await rollValue(item);
  } else if (target) {
    await rollValue(target);
  }
}

function dismissRerollNotice() {
  firstRollNoticeOpen.value = false;
  pendingReroll.value = null;
}

const rollAllLabel = computed(() =>
  activeRollTargets().some((target) => valueFor(target) === null)
    ? 'Roll starting values'
    : 'Reroll all starting values',
);

function toggleDiscipline(id: string) {
  const idx = selectedDisciplines.value.indexOf(id);
  if (idx !== -1) {
    selectedDisciplines.value.splice(idx, 1);
  } else if (selectedDisciplines.value.length < REQUIRED_BOOK1_DISCIPLINES) {
    selectedDisciplines.value.push(id);
  }
}

function beginAdventure() {
  if (!adventure.value || !previewCharacter.value) return;
  store.startNewAdventure(adventure.value.id, previewCharacter.value);
  router.push({ name: 'adventure' });
}
</script>

<template>
  <main class="page-container creation-page">
    <div v-if="!adventure" class="panel stack-md">
      <h2>No Adventure Selected</h2>
      <p class="muted-text">Return to the home screen and select or import an adventure first.</p>
      <button type="button" class="btn btn-primary" @click="router.push({ name: 'home' })">
        Back to Home
      </button>
    </div>

    <template v-else>
      <section class="creation-board">
        <header class="creation-heading">
          <div class="heading-copy">
            <span class="heading-kicker">{{ adventure.title }} · Kai Initiate</span>
            <h1>Create Character</h1>
          </div>
          <button type="button" class="cancel-button" @click="router.push({ name: 'home' })">
            Cancel
          </button>
        </header>

        <section class="identity-layout" aria-label="Character identity">
          <div class="portrait-placeholder" aria-hidden="true">
            <AssetIcon name="hero" :size="104" />
          </div>
          <div class="identity-field">
            <label for="char-name">Character Name</label>
            <input
              id="char-name"
              v-model="characterName"
              type="text"
              maxlength="32"
              placeholder="Name your Kai initiate"
            />
            <p>Write the name that will appear on your Action Chart.</p>
          </div>
        </section>

        <section
          v-if="rollingTarget !== null"
          class="random-table-draw"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <div class="random-table-heading">
            <span>Random Number Table</span>
            <strong>
              {{ rollSelectionComplete
                ? 'Your number is selected'
                : `Drawing ${rollTargetNames[rollingTarget]}` }}
            </strong>
          </div>
          <div class="random-table-grid" aria-hidden="true">
            <span
              v-for="number in rollTableNumbers"
              :key="number"
              class="random-table-number"
              :class="{ highlighted: highlightedRollNumber === number }"
            >
              {{ number }}
            </span>
          </div>
          <p>
            {{ rollSelectionComplete
              ? `Selected: ${highlightedRollNumber}`
              : `Selecting a number for ${rollTargetNames[rollingTarget]}...` }}
          </p>
        </section>

        <section class="attribute-grid" aria-label="Randomized starting attributes">
          <article class="attribute-card combat-attribute">
            <div class="attribute-heading">
              <span class="attribute-seal" aria-hidden="true">✧</span>
              <h2>Combat Skill</h2>
            </div>
            <div class="attribute-value">
              {{ combatRoll === null ? '—' : 10 + combatRoll }}
            </div>
            <div class="attribute-footer">
              <span>
                {{ combatRoll === null ? 'Awaiting first roll' : `10 + random number · ${combatRoll}` }}
              </span>
              <button
                type="button"
                :disabled="isRolling"
                :aria-label="combatRoll === null ? 'Roll Combat Skill' : 'Reroll Combat Skill'"
                @click="requestRoll('combat')"
              >
                {{ combatRoll === null ? 'Roll' : 'Reroll' }}
              </button>
            </div>
          </article>
          <article class="attribute-card endurance-attribute">
            <div class="attribute-heading">
              <span class="attribute-seal" aria-hidden="true">✺</span>
              <h2>Endurance</h2>
            </div>
            <div class="attribute-value">
              {{ enduranceRoll === null ? '—' : 20 + enduranceRoll }}
            </div>
            <div class="attribute-footer">
              <span>
                {{ enduranceRoll === null ? 'Awaiting first roll' : `20 + random number · ${enduranceRoll}` }}
              </span>
              <button
                type="button"
                :disabled="isRolling"
                :aria-label="enduranceRoll === null ? 'Roll Endurance' : 'Reroll Endurance'"
                @click="requestRoll('endurance')"
              >
                {{ enduranceRoll === null ? 'Roll' : 'Reroll' }}
              </button>
            </div>
          </article>
        </section>

        <section class="creation-section discipline-section">
          <div class="section-heading">
            <div>
              <h2>Disciplines</h2>
              <p>Choose five Kai Disciplines for this adventure.</p>
            </div>
            <span class="selection-count" :class="{ complete: canBegin }">
              {{ selectedDisciplines.length }} / {{ REQUIRED_BOOK1_DISCIPLINES }}
            </span>
          </div>

          <div class="discipline-grid">
            <button
              v-for="disc in BOOK1_DISCIPLINES"
              :key="disc.id"
              type="button"
              class="discipline-card"
              :class="{ selected: selectedDisciplines.includes(disc.id) }"
              :aria-pressed="selectedDisciplines.includes(disc.id)"
              :disabled="
                isRolling ||
                (!selectedDisciplines.includes(disc.id) &&
                  selectedDisciplines.length >= REQUIRED_BOOK1_DISCIPLINES)
              "
              @click="toggleDiscipline(disc.id)"
            >
              <AssetIcon :name="disc.id" :size="48" />
              <span class="discipline-copy">
                <strong>{{ disc.name }}</strong>
                <span>{{ disc.description }}</span>
              </span>
              <span v-if="selectedDisciplines.includes(disc.id)" class="selected-mark" aria-label="Selected">
                ✓
              </span>
            </button>
          </div>

          <div v-if="hasWeaponskill" class="weaponskill-box">
            <div class="weaponskill-title">
              <strong>Weaponskill Mastery</strong>
              <span>
                {{ selectedWeaponSkillId
                  ? `${BOOK1_ITEMS[selectedWeaponSkillId].name} · +2 Combat Skill when carried`
                  : 'Roll the Weaponskill Table to determine your mastered weapon.' }}
              </span>
            </div>
            <div class="weaponskill-controls">
              <button
                type="button"
                :disabled="isRolling"
                :aria-label="weaponSkillRoll === null ? 'Roll Weaponskill weapon' : 'Reroll Weaponskill weapon'"
                @click="requestRoll('weaponskill')"
              >
                {{ weaponSkillRoll === null ? 'Roll weapon' : 'Reroll weapon' }}
              </button>
            </div>
          </div>
        </section>

        <section class="creation-section equipment-section">
          <div class="section-heading">
            <div>
              <h2>Equipment</h2>
              <p>Your Action Chart begins with these items and resources.</p>
            </div>
          </div>
          <div class="equipment-grid">
            <div class="equipment-slot fixed-equipment">
              <span class="equipment-mark" aria-hidden="true">AXE</span>
              <div>
                <strong>Starting Kit</strong>
                <span>Axe · 1 Meal · Map of Sommerlund</span>
              </div>
            </div>
            <div class="equipment-slot random-equipment">
              <span class="equipment-mark" aria-hidden="true">?</span>
              <div class="equipment-detail">
                <strong>{{ bonusItemPreview?.label ?? 'Awaiting first roll' }}</strong>
                <span>
                  {{ bonusEquipRoll === null ? 'Roll to determine additional item' : `Random item · roll ${bonusEquipRoll}` }}
                </span>
              </div>
              <button
                type="button"
                :disabled="isRolling"
                :aria-label="bonusEquipRoll === null ? 'Roll starting equipment' : 'Reroll starting equipment'"
                @click="requestRoll('equipment')"
              >
                {{ bonusEquipRoll === null ? 'Roll' : 'Reroll' }}
              </button>
            </div>
            <div class="equipment-slot gold-equipment">
              <span class="equipment-mark" aria-hidden="true">GC</span>
              <div class="equipment-detail">
                <strong>{{ goldRoll === null ? '— Gold Crowns' : `${goldRoll} Gold Crowns` }}</strong>
                <span>
                  {{ goldRoll === null ? 'Awaiting first roll' : `Random starting money · roll ${goldRoll}` }}
                </span>
              </div>
              <button
                type="button"
                :disabled="isRolling"
                :aria-label="goldRoll === null ? 'Roll Gold Crowns' : 'Reroll Gold Crowns'"
                @click="requestRoll('gold')"
              >
                {{ goldRoll === null ? 'Roll' : 'Reroll' }}
              </button>
            </div>
            <button
              type="button"
              class="roll-all-button"
              :disabled="isRolling"
              @click="requestRoll('all')"
            >
              {{ rollAllLabel }}
            </button>
          </div>
        </section>

        <section class="creation-section mode-section">
          <div class="section-heading">
            <div>
              <h2>Choose Your Path</h2>
              <p>Set the rules for this character.</p>
            </div>
          </div>
          <div class="mode-grid">
            <button
              type="button"
              class="mode-card standard-mode"
              :class="{ selected: gameMode === 'standard' }"
              :aria-pressed="gameMode === 'standard'"
              @click="gameMode = 'standard'"
            >
              <span class="mode-art standard-art" aria-hidden="true"><span>✦</span></span>
              <span class="mode-copy">
                <strong>Standard</strong>
                <span>Reload a saved checkpoint after death.</span>
              </span>
              <span class="mode-seal" aria-hidden="true">{{ gameMode === 'standard' ? '✓' : '○' }}</span>
            </button>
            <button
              type="button"
              class="mode-card hard-mode"
              :class="{ selected: gameMode === 'hard' }"
              :aria-pressed="gameMode === 'hard'"
              @click="gameMode = 'hard'"
            >
              <span class="mode-art hard-art" aria-hidden="true"><span>✕</span></span>
              <span class="mode-copy">
                <strong>Hard</strong>
                <span>Death is permanent. Saves cannot restore this hero.</span>
              </span>
              <span class="mode-seal" aria-hidden="true">{{ gameMode === 'hard' ? '✓' : '○' }}</span>
            </button>
          </div>
        </section>

        <button
          type="button"
          class="begin-button"
          :disabled="!canBegin || !previewCharacter"
          @click="beginAdventure"
        >
          <span>Begin Adventure</span>
          <small v-if="!canBegin">
            {{
              selectedDisciplines.length !== REQUIRED_BOOK1_DISCIPLINES
                ? 'Select exactly five disciplines'
                : 'Make all required starting rolls'
            }}
          </small>
        </button>
      </section>
    </template>

    <div
      v-if="firstRollNoticeOpen"
      class="first-roll-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="first-roll-title"
    >
      <section class="first-roll-notice">
        <span class="first-roll-kicker">A note from the book</span>
        <h2 id="first-roll-title">The first result stands</h2>
        <p>
          Book One keeps the first number you pick from the Random Number Table. Rerolls are not part
          of the original rules; choosing to reroll is a house rule and will replace your result.
        </p>
        <div class="first-roll-actions">
          <button type="button" class="keep-roll-button" @click="dismissRerollNotice">
            Understood
          </button>
          <button type="button" class="override-roll-button" @click="confirmReroll">
            Roll anyway
          </button>
        </div>
      </section>
    </div>
  </main>
</template>

<style scoped>
.creation-page {
  max-width: 920px;
}

.creation-board {
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  gap: clamp(1rem, 3vw, 1.6rem);
  overflow: hidden;
  padding: clamp(1rem, 4vw, 2.2rem);
  border: 1px solid #80633c;
  outline: 1px solid rgba(208, 164, 92, 0.35);
  outline-offset: -7px;
  border-radius: 8px;
  background:
    radial-gradient(ellipse at 50% 0, rgba(182, 129, 59, 0.14), transparent 44%),
    repeating-linear-gradient(0deg, rgba(255, 227, 170, 0.018) 0 1px, transparent 1px 5px),
    linear-gradient(145deg, #292017, #171411 50%, #211912);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55), inset 0 0 70px rgba(0, 0, 0, 0.48);
}

.creation-board::before,
.creation-board::after {
  position: absolute;
  z-index: -1;
  color: rgba(202, 151, 79, 0.34);
  font-family: var(--font-story);
  pointer-events: none;
}

.creation-board::before {
  content: '✦';
  top: 0.45rem;
  left: 0.8rem;
  font-size: 1.5rem;
}

.creation-board::after {
  content: '✦';
  right: 0.8rem;
  bottom: 0.45rem;
  font-size: 1.5rem;
}

.creation-heading {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 3.8rem;
  padding: 0.55rem 4rem;
  color: #2a1c12;
  text-align: center;
  background: linear-gradient(180deg, #e0c596, #b99766 55%, #d2b27f);
  border: 1px solid #6f4a27;
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.45), inset 0 0 0 3px rgba(83, 49, 26, 0.22);
}

.heading-copy h1 {
  margin: 0;
  color: #271a11;
  font-family: var(--font-story);
  font-size: clamp(1.35rem, 4vw, 1.9rem);
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.heading-kicker {
  display: block;
  margin-bottom: 0.1rem;
  color: #513821;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.13em;
  text-transform: uppercase;
}

.cancel-button {
  position: absolute;
  right: 0.7rem;
  top: 50%;
  min-height: 38px;
  padding: 0.35rem 0.65rem;
  transform: translateY(-50%);
  border: 1px solid rgba(57, 35, 18, 0.45);
  border-radius: 4px;
  background: rgba(76, 48, 28, 0.12);
  color: #352416;
  font-size: 0.8rem;
  cursor: pointer;
}

.cancel-button:hover {
  background: rgba(76, 48, 28, 0.22);
}

.identity-layout {
  display: grid;
  grid-template-columns: 112px minmax(0, 1fr);
  gap: 1rem;
  align-items: stretch;
}

.portrait-placeholder {
  display: flex;
  min-height: 122px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.3rem;
  border: 1px solid #876c49;
  outline: 1px solid rgba(198, 155, 94, 0.3);
  outline-offset: -5px;
  overflow: hidden;
  background-image: url('/assets/ink/original-drawings.jpg');
  background-size: 896px auto;
  background-position: -38px -70px;
  background-repeat: no-repeat;
  color: #bca27b;
  font-family: var(--font-story);
  font-size: 0.75rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.portrait-placeholder-mark {
  color: rgba(222, 189, 134, 0.78);
  font-size: 2rem;
  text-shadow: 0 1px 5px rgba(0, 0, 0, 0.8);
}

.identity-field {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 0.4rem;
  min-width: 0;
  padding: 0.75rem 1rem;
  border: 3px double #76512e;
  border-radius: 4px;
  background:
    repeating-linear-gradient(90deg, rgba(76, 48, 26, 0.025) 0 2px, transparent 2px 6px),
    linear-gradient(180deg, #d6bd93, #b99a6b);
  color: #38281b;
}

.identity-field label {
  color: #4c3422;
  font-family: var(--font-story);
  font-size: 0.82rem;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.identity-field input {
  width: 100%;
  min-height: 44px;
  padding: 0.35rem 0.5rem;
  border: 0;
  border-bottom: 1px solid rgba(65, 43, 26, 0.55);
  outline: none;
  background: transparent;
  color: #261b12;
  font-family: var(--font-story);
  font-size: clamp(1.05rem, 3vw, 1.4rem);
}

.identity-field input:focus {
  border-bottom-color: #5b291d;
  box-shadow: 0 2px 0 rgba(92, 43, 30, 0.28);
}

.identity-field input::placeholder {
  color: rgba(49, 35, 22, 0.48);
}

.identity-field p {
  margin: 0;
  color: #634a30;
  font-size: 0.72rem;
}

.random-table-draw {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0.8rem 1rem;
  border: 1px solid #9a7644;
  background:
    repeating-linear-gradient(90deg, rgba(76, 48, 26, 0.025) 0 2px, transparent 2px 6px),
    linear-gradient(180deg, #d6bd93, #b99a6b);
  color: #38281b;
  box-shadow: inset 0 0 0 3px rgba(83, 49, 26, 0.12);
}

.random-table-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.35rem 0.8rem;
  color: #513821;
  font-family: var(--font-story);
  font-size: 0.78rem;
}

.random-table-heading > span {
  font-weight: 800;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.random-table-heading strong {
  font-size: 0.72rem;
}

.random-table-grid {
  display: grid;
  grid-template-columns: repeat(10, minmax(0, 1fr));
  gap: 0.3rem;
}

.random-table-number {
  display: grid;
  min-height: 2rem;
  place-items: center;
  border: 1px solid rgba(77, 49, 27, 0.48);
  background: rgba(249, 234, 205, 0.38);
  color: #49331e;
  font-family: var(--font-mono);
  font-size: 0.85rem;
  font-weight: 700;
  transition:
    background-color 100ms ease,
    color 100ms ease,
    transform 100ms ease,
    box-shadow 100ms ease;
}

.random-table-number.highlighted {
  transform: scale(1.08);
  border-color: #70491e;
  background: #e6c46f;
  color: #2a1c12;
  box-shadow: 0 0 0 2px rgba(112, 73, 30, 0.22);
}

.random-table-draw p {
  margin: 0;
  color: #634a30;
  font-size: 0.72rem;
  font-weight: 700;
  text-align: center;
}

.attribute-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.8rem;
}

.attribute-card {
  min-width: 0;
  padding: 0.7rem 0.9rem;
  border: 1px solid #9a7644;
  outline: 1px solid rgba(216, 175, 103, 0.28);
  outline-offset: -5px;
  color: #f0dfc0;
  background:
    radial-gradient(circle at 18% 50%, rgba(218, 164, 73, 0.19), transparent 35%),
    linear-gradient(135deg, #542a20, #261914);
}

.endurance-attribute {
  background:
    radial-gradient(circle at 18% 50%, rgba(188, 162, 85, 0.22), transparent 35%),
    linear-gradient(135deg, #46402a, #1c1b15);
}

.attribute-heading {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #e3c88e;
}

.attribute-heading h2 {
  margin: 0;
  font-family: var(--font-story);
  font-size: 0.87rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.attribute-seal {
  display: grid;
  width: 30px;
  aspect-ratio: 1;
  place-items: center;
  border: 1px solid rgba(224, 184, 104, 0.65);
  border-radius: 50%;
  color: #e5bf69;
  font-size: 1.05rem;
}

.attribute-value {
  margin: 0.1rem 0;
  color: #f2dfbd;
  font-family: var(--font-story);
  font-size: clamp(1.7rem, 5vw, 2.3rem);
  font-weight: 800;
  line-height: 1.05;
  text-align: center;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.6);
}

.attribute-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  color: #cbb897;
  font-size: 0.68rem;
}

.attribute-footer button,
.equipment-slot button,
.roll-all-button,
.weaponskill-controls button {
  min-height: 36px;
  padding: 0.3rem 0.7rem;
  border: 1px solid #9d7a47;
  border-radius: 4px;
  background: linear-gradient(#d4b77f, #a98552);
  color: #332316;
  font-weight: 800;
  cursor: pointer;
}

.attribute-footer button:hover,
.equipment-slot button:hover,
.roll-all-button:hover,
.weaponskill-controls button:hover {
  filter: brightness(1.12);
}

.creation-section {
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}

.section-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.35rem 0.6rem;
  border-block: 1px solid rgba(194, 146, 77, 0.65);
  background: linear-gradient(90deg, transparent, rgba(182, 131, 63, 0.22), transparent);
}

.section-heading h2 {
  margin: 0;
  color: #e1c48b;
  font-family: var(--font-story);
  font-size: 1.1rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.section-heading p {
  margin: 0.1rem 0 0;
  color: #b4a083;
  font-size: 0.76rem;
}

.selection-count {
  flex: 0 0 auto;
  padding: 0.25rem 0.6rem;
  border: 1px solid #9b5539;
  border-radius: 999px;
  color: #e7b08b;
  font-family: var(--font-mono);
  font-size: 0.76rem;
}

.selection-count.complete {
  border-color: #b69451;
  color: #efd292;
}

.discipline-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.55rem;
}

.discipline-card {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 78px;
  align-items: center;
  gap: 0.55rem;
  padding: 0.55rem;
  overflow: hidden;
  border: 3px double #6f4b2d;
  border-radius: 5px;
  background:
    repeating-linear-gradient(0deg, rgba(69, 43, 24, 0.03) 0 1px, transparent 1px 4px),
    linear-gradient(180deg, #d1b58a, #a9865b);
  color: #332419;
  text-align: left;
  cursor: pointer;
  transition: filter 0.15s ease, transform 0.15s ease, box-shadow 0.15s ease;
}

.discipline-card:hover:not(:disabled) {
  filter: brightness(1.1);
  transform: translateY(-1px);
}

.discipline-card:focus-visible,
.mode-card:focus-visible,
.begin-button:focus-visible,
.equipment-slot button:focus-visible,
.attribute-footer button:focus-visible {
  outline: 3px solid #f2cf7d;
  outline-offset: 2px;
}

.discipline-card.selected {
  border-color: #e0b75f;
  background:
    radial-gradient(circle at 18% 50%, rgba(255, 238, 183, 0.34), transparent 48%),
    linear-gradient(180deg, #dec493, #ba9666);
  box-shadow: 0 0 0 1px rgba(230, 184, 96, 0.38), 0 4px 12px rgba(0, 0, 0, 0.25);
}

.discipline-card:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}

.discipline-mark {
  display: grid;
  flex: 0 0 34px;
  width: 34px;
  aspect-ratio: 1;
  place-items: center;
  border: 1px solid rgba(77, 49, 27, 0.68);
  border-radius: 50%;
  color: #50351f;
  font-family: var(--font-story);
  font-size: 0.68rem;
  font-weight: 900;
  letter-spacing: -0.05em;
  box-shadow: inset 0 0 0 3px rgba(92, 61, 34, 0.12);
}

.discipline-card:nth-child(-n+6) .discipline-mark {
  background-image: url('/assets/ink/original-drawings.jpg');
  background-size: 544px auto;
  background-repeat: no-repeat;
  color: transparent;
}
.discipline-card:nth-child(1) .discipline-mark { background-position: -134px -39px; }
.discipline-card:nth-child(2) .discipline-mark { background-position: -168px -39px; }
.discipline-card:nth-child(3) .discipline-mark { background-position: -202px -39px; }
.discipline-card:nth-child(4) .discipline-mark { background-position: -134px -78px; }
.discipline-card:nth-child(5) .discipline-mark { background-position: -168px -78px; }
.discipline-card:nth-child(6) .discipline-mark { background-position: -202px -78px; }

.discipline-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 0.13rem;
}

.discipline-copy strong {
  overflow: hidden;
  font-family: var(--font-story);
  font-size: 0.75rem;
  line-height: 1.15;
  text-overflow: ellipsis;
}

.discipline-copy > span {
  display: -webkit-box;
  overflow: hidden;
  color: #604932;
  font-size: 0.62rem;
  line-height: 1.2;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.selected-mark {
  position: absolute;
  top: 0.15rem;
  right: 0.22rem;
  color: #635020;
  font-size: 0.78rem;
  font-weight: 900;
}

.weaponskill-box {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.7rem;
  padding: 0.7rem;
  border: 1px solid #997546;
  background: rgba(197, 155, 94, 0.1);
}

.weaponskill-title,
.weaponskill-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.weaponskill-title {
  flex-direction: column;
  align-items: flex-start;
  gap: 0.1rem;
  color: #e3c992;
  font-size: 0.8rem;
}

.weaponskill-title span {
  color: #bca885;
  font-size: 0.7rem;
}

.weaponskill-controls select {
  min-height: 38px;
  max-width: 180px;
  padding: 0.35rem 0.55rem;
  border: 1px solid #876743;
  border-radius: 4px;
  background: #d1b58a;
  color: #302217;
}

.weaponskill-controls button {
  min-height: 38px;
}

.equipment-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem;
}

.equipment-slot {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 0.65rem;
  padding: 0.55rem 0.7rem;
  border: 3px double #6e4a2c;
  border-radius: 5px;
  background: linear-gradient(180deg, #d0b58a, #a8875e);
  color: #36261a;
}

.equipment-mark {
  display: grid;
  flex: 0 0 38px;
  width: 38px;
  height: 38px;
  place-items: center;
  border: 1px solid rgba(68, 45, 28, 0.62);
  border-radius: 50%;
  color: #583b23;
  font-family: var(--font-story);
  font-size: 0.61rem;
  font-weight: 900;
}

.equipment-slot > div {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.1rem;
}

.equipment-slot strong {
  overflow: hidden;
  font-family: var(--font-story);
  font-size: 0.78rem;
  line-height: 1.2;
  text-overflow: ellipsis;
}

.equipment-slot span:not(.equipment-mark) {
  color: #654d34;
  font-size: 0.66rem;
  line-height: 1.2;
}

.equipment-slot button {
  flex: 0 0 auto;
  min-height: 36px;
}

.roll-all-button {
  grid-column: 1 / -1;
  justify-self: center;
  min-width: min(100%, 260px);
}

.first-roll-backdrop {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(6, 8, 12, 0.82);
}

.first-roll-notice {
  width: min(100%, 420px);
  padding: 1.4rem;
  border: 1px solid #aa854e;
  outline: 1px solid rgba(216, 175, 103, 0.28);
  outline-offset: -6px;
  background:
    radial-gradient(ellipse at 50% 0, rgba(182, 129, 59, 0.16), transparent 50%),
    linear-gradient(145deg, #292017, #171411 60%, #211912);
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.7);
  color: #e8d6b3;
}

.first-roll-kicker {
  color: #d7b879;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

.first-roll-notice h2 {
  margin: 0.4rem 0 0.65rem;
  color: #edcf91;
  font-family: var(--font-story);
  font-size: 1.3rem;
}

.first-roll-notice p {
  margin: 0;
  line-height: 1.55;
}

.first-roll-actions {
  display: flex;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 0.6rem;
  margin-top: 1rem;
}

.first-roll-actions button {
  min-height: 44px;
  padding: 0.55rem 1rem;
  border: 1px solid #9d7a47;
  border-radius: 4px;
  background: linear-gradient(#d4b77f, #a98552);
  color: #332316;
  font-weight: 800;
  cursor: pointer;
}

.first-roll-actions .keep-roll-button {
  border-color: #796548;
  background: #30271d;
  color: #e8d6b3;
}

.first-roll-actions .override-roll-button {
  border-color: #bc9456;
  background: linear-gradient(#dfbe7c, #aa824b);
}

.mode-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.7rem;
}

.mode-card {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 94px;
  align-items: center;
  gap: 0.7rem;
  padding: 0.55rem;
  overflow: hidden;
  border: 1px solid #9c7848;
  border-radius: 6px;
  background: #29231a;
  color: #e5d1a9;
  text-align: left;
  cursor: pointer;
  opacity: 0.7;
  transition: opacity 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}

.mode-card.selected {
  border: 2px solid #d5ab5d;
  box-shadow: 0 0 0 2px rgba(206, 160, 81, 0.22), 0 5px 16px rgba(0, 0, 0, 0.28);
  opacity: 1;
}

.mode-card.hard-mode {
  border-color: #8c4c3e;
  background: #291a18;
}

.mode-card.hard-mode.selected {
  border-color: #c96955;
  box-shadow: 0 0 0 2px rgba(190, 75, 58, 0.2), 0 5px 16px rgba(0, 0, 0, 0.28);
}

.mode-art {
  display: grid;
  flex: 0 0 72px;
  width: 72px;
  height: 66px;
  place-items: center;
  border: 1px solid rgba(203, 160, 88, 0.68);
  background:
    radial-gradient(circle at 50% 35%, rgba(240, 196, 111, 0.42), transparent 29%),
    linear-gradient(165deg, #4c472c, #17251c 55%, #39261a);
}

.mode-art span {
  color: #dbb25d;
  font-size: 1.8rem;
  text-shadow: 0 1px 6px #21170d;
}

.hard-art {
  border-color: rgba(197, 94, 73, 0.68);
  background:
    radial-gradient(circle at 50% 35%, rgba(187, 80, 57, 0.35), transparent 31%),
    linear-gradient(165deg, #4d2826, #1b1716 55%, #301817);
}

.hard-art span {
  color: #c75d4d;
}

.mode-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 0.25rem;
}

.mode-copy strong {
  font-family: var(--font-story);
  font-size: 0.92rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.mode-copy span {
  color: #c4b38f;
  font-size: 0.7rem;
  line-height: 1.3;
}

.hard-mode .mode-copy span {
  color: #d3a197;
}

.mode-seal {
  align-self: flex-start;
  color: #e4be71;
  font-size: 1.05rem;
}

.hard-mode .mode-seal {
  color: #ce7460;
}

.begin-button {
  display: flex;
  min-height: 62px;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 0.08rem;
  width: min(100%, 500px);
  align-self: center;
  padding: 0.65rem 1rem;
  border: 3px double #4f271a;
  border-radius: 5px;
  background:
    linear-gradient(90deg, transparent, rgba(255, 220, 147, 0.14), transparent),
    linear-gradient(180deg, #d7b16e, #a5773e);
  color: #2c1b10;
  box-shadow: 0 5px 16px rgba(0, 0, 0, 0.38), inset 0 0 0 2px rgba(241, 208, 144, 0.2);
  cursor: pointer;
}

.begin-button span {
  font-family: var(--font-story);
  font-size: 1.12rem;
  font-weight: 900;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.begin-button small {
  font-size: 0.68rem;
}

.begin-button:hover:not(:disabled) {
  filter: brightness(1.12);
}

.begin-button:disabled {
  border-color: #6a5945;
  background: linear-gradient(#93846d, #685946);
  color: #d3c4a9;
  cursor: not-allowed;
  opacity: 0.68;
}

@media (max-width: 640px) {
  .creation-board {
    gap: 1rem;
    padding: 1.1rem 0.85rem;
  }

  .creation-heading {
    justify-content: flex-start;
    min-height: 3.5rem;
    padding: 0.5rem 3.8rem 0.5rem 0.7rem;
    text-align: left;
  }

  .heading-kicker {
    font-size: 0.58rem;
  }

  .cancel-button {
    right: 0.55rem;
  }

  .identity-layout {
    grid-template-columns: 76px minmax(0, 1fr);
    gap: 0.65rem;
  }

  .portrait-placeholder {
    min-height: 104px;
  }

  .attribute-grid {
    gap: 0.5rem;
  }

  .attribute-card {
    padding: 0.65rem 0.55rem;
  }

  .attribute-footer {
    font-size: 0.6rem;
  }

  .attribute-footer button {
    min-height: 34px;
    padding-inline: 0.55rem;
  }

  .discipline-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .equipment-grid {
    grid-template-columns: 1fr;
  }

  .roll-all-button {
    grid-column: auto;
  }
}

@media (max-width: 430px) {
  .random-table-grid {
    gap: 0.18rem;
  }

  .random-table-number {
    min-height: 1.8rem;
    font-size: 0.78rem;
  }

  .discipline-card {
    min-height: 70px;
    gap: 0.4rem;
    padding: 0.4rem;
  }

  .discipline-mark {
    flex-basis: 30px;
    width: 30px;
    font-size: 0.6rem;
  }

  .discipline-copy strong {
    font-size: 0.69rem;
  }

  .discipline-copy > span {
    font-size: 0.57rem;
  }

  .mode-grid {
    grid-template-columns: 1fr;
  }

  .mode-card {
    min-height: 80px;
  }

  .mode-art {
    flex-basis: 62px;
    width: 62px;
    height: 58px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .random-table-number {
    transition: none;
  }
}

/* Moss and stone palette shared with the adventure screen. */
.creation-board {
  background: repeating-linear-gradient(0deg, #152920 0, #152920 31px, #1d382b 32px);
  border: 2px solid #72977c;
  outline-color: #476d52;
  box-shadow: 3px 4px 0 #07120b;
  color: #ecf5e9;
}

.creation-heading,
.identity-field,
.discipline-card,
.equipment-slot,
.mode-card {
  background: #203d2f;
  border-color: #7aa085;
  color: #f0f7ea;
  box-shadow: 2px 2px 0 #07120b;
}

.heading-copy h1,
.heading-kicker,
.identity-field label,
.section-heading h2,
.section-heading p,
.discipline-copy > span,
.equipment-slot span:not(.equipment-mark) {
  color: #e5f4e4;
}

.section-heading {
  background: transparent;
  border-color: #72977c;
}

.discipline-card.selected {
  background: #36684b;
  border-color: #b7e5b9;
  box-shadow: 2px 2px 0 #0b1c12;
}

.attribute-card {
  background: #173c2a;
  border-color: #709b79;
}

.identity-field input { color: #f0f7ea; border-bottom-color: #9dc9a6; }
.identity-field input::placeholder { color: #bad1bd; }
.identity-field input:focus-visible { outline: 3px solid #d5f7c9; outline-offset: 2px; }
.identity-field p { color: #c4d9c8; }
.cancel-button { color: #f0f7ea; border-color: #9dc9a6; background: #19372b; }
.discipline-mark, .equipment-mark { color: #e5f4e4; border-color: #a4cba9; }

.discipline-copy strong { font-size: 1rem; }
.discipline-copy > span { font-size: 0.85rem; }


/* Match the shared dark-stone surfaces while keeping the pixel-art details. */
.creation-board { background: #101f1a; border: 1px solid #527362; outline: none; box-shadow: 0 3px 0 #07100d; }
.creation-heading, .identity-field, .discipline-card, .equipment-slot, .mode-card {
  background: #172f25; border: 1px solid #527362; box-shadow: 0 2px 0 #09140f;
}
.discipline-card.selected, .mode-card.selected { background: #244b36; border-color: #a9e3b2; box-shadow: inset 3px 0 #a9e3b2; }
.section-heading { border-color: #527362; }
.discipline-card { align-items: center; }
.discipline-copy > span { display: block; overflow: visible; -webkit-line-clamp: unset; line-height: 1.4; }
.selected-mark { color: #d6f7d8; }
.portrait-placeholder { background: #101f1a; border: 1px solid #527362; outline: none; }
.attribute-footer button, .equipment-slot button, .roll-all-button, .weaponskill-controls button {
  color: #eff8e9; background: #254c38; border-color: #70927a;
}
.attribute-footer button:hover:not(:disabled), .equipment-slot button:hover:not(:disabled),
.roll-all-button:hover:not(:disabled), .weaponskill-controls button:hover:not(:disabled) { background: #35694b; }
@media (max-width: 640px) {
  .creation-board { border: 0; background: transparent; box-shadow: none; padding: .5rem 0; }
  .creation-heading { border: 0; background: transparent; box-shadow: none; }
  .identity-layout, .attribute-grid, .discipline-grid, .equipment-grid, .mode-grid { grid-template-columns: 1fr; }
  .identity-layout { justify-items: stretch; }
  .portrait-placeholder { min-height: 110px; }
  .identity-field, .equipment-slot { border: 0; box-shadow: none; }
  .section-heading { border: 0; padding-bottom: 1.5rem; background: url('/assets/pixel-ui/green-divider.svg') center bottom / min(100%, 28rem) 1.1rem no-repeat; }
  .discipline-card { padding: .7rem; }
  .attribute-footer button { min-height: 44px; }
}
</style>
