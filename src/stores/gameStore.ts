import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';
import {
  fetchDevSourceAdventures,
  loadStoredCustomAdventures,
} from '@/data/adventures';
import {
  prepareCharacterForMagnakaiAdventure,
  prepareCharacterForNextAdventure,
} from '@/engine/characterCreation';
import {
  GameEngine,
  type EvaluatedChoice,
  type EvaluatedInteractionOption,
  type InteractionResolution,
} from '@/engine/gameEngine';
import { parseAdventureJson, validateAdventure } from '@/services/adventureLoader';
import {
  listLocalImports,
  saveLocalImport,
} from '@/services/browserImport/localImportStorage';
import type { ImportedAsset } from '@/services/browserImport/semanticParser';
import { DiceService } from '@/services/dice';
import { SaveStorageService } from '@/services/storage';
import type {
  Adventure,
  AdventureSummary,
  Character,
  DiceRollRecord,
  EngineState,
  GameSave,
  StoryNode,
} from '@/types/game';

const ACTIVE_SLOT_KEY = 'chronicle_active_slot_v2';

export const useGameStore = defineStore('game', () => {
  const dice = new DiceService();
  const storage = new SaveStorageService();
  const engine = new GameEngine(dice, storage);

  const adventures = ref<Adventure[]>(loadStoredCustomAdventures(storage));
  const selectedAdventureId = ref<string>(adventures.value[0]?.id ?? '');
  const state = shallowRef<EngineState | null>(null);
  const saves = ref<GameSave[]>(storage.listSaves());
  const diceHistory = ref<DiceRollRecord[]>([...dice.getHistory()]);
  const errorMessage = ref<string | null>(null);

  function setActiveSessionSlot(slotId: string | null): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (slotId) {
      window.sessionStorage.setItem(ACTIVE_SLOT_KEY, slotId);
    } else {
      window.sessionStorage.removeItem(ACTIVE_SLOT_KEY);
    }
  }

  function restoreActiveSessionIfPresent(): void {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    const slotId = window.sessionStorage.getItem(ACTIVE_SLOT_KEY);
    if (!slotId) return;
    const save = storage.getSave(slotId);
    if (!save || !storage.canRestoreSave(save)) {
      window.sessionStorage.removeItem(ACTIVE_SLOT_KEY);
      return;
    }
    const adv = adventures.value.find((a) => a.id === save.adventureId);
    if (adv) {
      state.value = engine.loadFromSave(save, adv);
    }
  }

  async function initAdventures(): Promise<void> {
    const custom = loadStoredCustomAdventures(storage);
    const startupErrors: string[] = [];
    let imported: Adventure[] = [];
    try {
      const stored = await listLocalImports();
      for (const [index, adventure] of stored.entries()) {
        const validation = validateAdventure(adventure);
        if (validation.valid) {
          imported.push(adventure);
        } else {
          startupErrors.push(
            `Local browser import ${index + 1} is invalid: ${validation.errors.join(' ')}`,
          );
        }
      }
    } catch (error) {
      startupErrors.push(
        `Local browser imports could not be loaded: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    let devLocal: Adventure[] = [];
    try {
      devLocal = await fetchDevSourceAdventures();
    } catch (error) {
      startupErrors.push(
        `Local semantic adventure could not be loaded: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
    const map = new Map<string, Adventure>();
    for (const adv of [...devLocal, ...custom, ...imported, ...adventures.value]) {
      map.set(adv.id, adv);
    }
    adventures.value = Array.from(map.values());
    errorMessage.value = startupErrors.length > 0 ? startupErrors.join(' ') : null;
    if (!adventures.value.some((a) => a.id === selectedAdventureId.value)) {
      selectedAdventureId.value = adventures.value[0]?.id ?? '';
    }
    if (!state.value) {
      restoreActiveSessionIfPresent();
    }
  }

  void initAdventures();

  const adventureSummaries = computed<AdventureSummary[]>(() =>
    adventures.value.map((a) => ({
      id: a.id,
      title: a.title,
      subtitle: a.subtitle,
      summary: a.summary,
      nodeCount: Object.keys(a.nodes).length,
      estimatedMinutes: a.estimatedMinutes,
    })),
  );

  const selectedAdventure = computed<Adventure | null>(
    () =>
      adventures.value.find((a) => a.id === selectedAdventureId.value) ??
      adventures.value[0] ??
      null,
  );

  const currentNode = computed<StoryNode | null>(() => {
    if (!state.value) return null;
    return engine.getCurrentNode(state.value);
  });

  const evaluatedChoices = computed<EvaluatedChoice[]>(() => {
    if (!state.value) return [];
    return engine.getEvaluatedChoices(state.value);
  });

  const evaluatedInteractionOptions = computed<EvaluatedInteractionOption[]>(() => {
    if (!state.value) return [];
    return engine.getInteractionOptions(state.value);
  });

  const canGoBack = computed(() =>
    state.value ? engine.canGoBack(state.value) : false,
  );

  const restorableSaves = computed<GameSave[]>(() =>
    saves.value.filter((s) => storage.canRestoreSave(s)),
  );

  const mostRecentRestorableSave = computed<GameSave | null>(
    () => restorableSaves.value[0] ?? null,
  );

  const completedSaves = computed<GameSave[]>(() =>
    saves.value.filter((s) => s.character.status === 'completed'),
  );

  function refreshSaves(): void {
    saves.value = storage.listSaves();
  }

  function selectAdventure(adventureId: string): void {
    selectedAdventureId.value = adventureId;
  }

  function importAdventureJsonText(jsonText: string): {
    adventure: Adventure;
    warnings: string[];
  } {
    const result = parseAdventureJson(jsonText);
    errorMessage.value = null;
    storage.saveCustomAdventure(result.adventure);
    const map = new Map<string, Adventure>();
    for (const adv of adventures.value) {
      map.set(adv.id, adv);
    }
    map.set(result.adventure.id, result.adventure);
    adventures.value = Array.from(map.values());
    selectedAdventureId.value = result.adventure.id;
    return result;
  }

  async function importBrowserAdventure(
    adventure: Adventure,
    assets: ImportedAsset[],
  ): Promise<{ adventure: Adventure; warnings: string[] }> {
    const validation = validateAdventure(adventure);
    if (!validation.valid) {
      throw new Error(`Imported adventure is invalid: ${validation.errors.join(' ')}`);
    }
    await saveLocalImport(adventure, assets);
    const map = new Map(adventures.value.map((item) => [item.id, item]));
    map.set(adventure.id, adventure);
    adventures.value = Array.from(map.values());
    selectedAdventureId.value = adventure.id;
    errorMessage.value = null;
    return { adventure, warnings: validation.warnings };
  }

  function startNewAdventure(adventureId: string, character: Character): void {
    const adventure = adventures.value.find((a) => a.id === adventureId);
    if (!adventure) {
      throw new Error(`Adventure "${adventureId}" not found.`);
    }
    dice.clearHistory();
    diceHistory.value = [];
    errorMessage.value = null;
    state.value = engine.startAdventure(adventure, character);
    const autoSlotId = `autosave-${character.id}`;
    engine.saveToSlot(state.value, autoSlotId, `${character.name} (Auto)`);
    setActiveSessionSlot(autoSlotId);
    refreshSaves();
  }

  function continueWithCompletedCharacter(
    saveId: string,
    targetAdventureId: string,
    bonusDisciplineId?: string,
    weaponSkillWeaponId?: string,
    magnakaiDisciplineIds: string[] = [],
    magnakaiWeaponIds: string[] = [],
  ): void {
    const save = storage.getSave(saveId);
    if (!save || save.character.status !== 'completed') {
      throw new Error('Completed character save not found.');
    }
    const targetAdventure = adventures.value.find((item) => item.id === targetAdventureId);
    const nextChar =
      targetAdventure?.ruleProfileId === 'lone-wolf-magnakai' &&
      magnakaiDisciplineIds.length > 0
        ? prepareCharacterForMagnakaiAdventure(
            save.character,
            magnakaiDisciplineIds,
            magnakaiWeaponIds,
          )
        : prepareCharacterForNextAdventure(
            save.character,
            bonusDisciplineId,
            weaponSkillWeaponId,
            targetAdventure?.ruleProfileId,
          );
    startNewAdventure(targetAdventureId, nextChar);
  }

  function persistAutoProgress(): void {
    if (!state.value) return;
    if (state.value.character.status === 'alive') {
      const autoSlotId = `autosave-${state.value.character.id}`;
      engine.saveToSlot(
        state.value,
        autoSlotId,
        `${state.value.character.name} (Auto)`,
      );
      setActiveSessionSlot(autoSlotId);
      refreshSaves();
    } else if (state.value.character.status === 'completed') {
      const completedSlotId = `completed-${state.value.character.id}-${state.value.adventure.id}`;
      engine.saveToSlot(
        state.value,
        completedSlotId,
        `${state.value.character.name} (Completed)`,
      );
      refreshSaves();
    } else if (
      state.value.character.status === 'dead' &&
      state.value.character.gameMode === 'hard'
    ) {
      setActiveSessionSlot(null);
      refreshSaves();
    }
  }

  function chooseOption(choiceId: string): void {
    if (!state.value) return;
    errorMessage.value = null;
    state.value = engine.chooseOption(state.value, choiceId);
    diceHistory.value = [...dice.getHistory()];
    persistAutoProgress();
  }

  function resolveInteraction(resolution: InteractionResolution): boolean {
    if (!state.value) return false;
    const result = engine.resolveInteraction(state.value, resolution);
    if (result.errors.length > 0) {
      errorMessage.value = result.errors.join(' ');
      return false;
    }
    state.value = result.state;
    errorMessage.value = null;
    persistAutoProgress();
    return true;
  }

  function goBack(): boolean {
    if (!state.value) return false;
    const currentState = state.value;
    const previousState = engine.goBack(currentState);
    if (!previousState) return false;
    if (currentState.character.status === 'completed') {
      storage.deleteSave(
        `completed-${currentState.character.id}-${currentState.adventure.id}`,
      );
    }
    state.value = previousState;
    errorMessage.value = null;
    persistAutoProgress();
    return true;
  }

  function resolveDiceCheck(): DiceRollRecord | null {
    if (!state.value) return null;
    errorMessage.value = null;
    const res = engine.resolveNodeDiceCheck(state.value);
    state.value = res.state;
    diceHistory.value = [...dice.getHistory()];
    persistAutoProgress();
    return res.roll;
  }

  function rollManualDie(sides = 6, context = 'Manual Die Roll'): DiceRollRecord {
    const roll = dice.rollDie(sides, context);
    diceHistory.value = [...dice.getHistory()];
    if (state.value) {
      state.value = engine.recordManualRoll(state.value, roll);
    }
    return roll;
  }

  function rollManualTable(context = 'Random Number Table'): DiceRollRecord {
    const roll = dice.rollRandomTable(0, 9, context);
    diceHistory.value = [...dice.getHistory()];
    if (state.value) {
      state.value = engine.recordManualRoll(state.value, roll);
    }
    return roll;
  }

  function fightRound(usePsiSurge = false): void {
    if (!state.value) return;
    errorMessage.value = null;
    state.value = engine.fightCombatRound(state.value, usePsiSurge);
    diceHistory.value = [...dice.getHistory()];
    persistAutoProgress();
  }

  function evadeCombat(): void {
    if (!state.value) return;
    errorMessage.value = null;
    state.value = engine.evadeCombat(state.value);
    diceHistory.value = [...dice.getHistory()];
    persistAutoProgress();
  }

  function equipItem(itemId: string): void {
    if (!state.value) return;
    state.value = engine.equipItem(state.value, itemId);
    persistAutoProgress();
  }

  function unequipItem(itemId: string): void {
    if (!state.value) return;
    state.value = engine.unequipItem(state.value, itemId);
    persistAutoProgress();
  }

  function removeItem(itemId: string): void {
    if (!state.value) return;
    state.value = engine.removeItem(state.value, itemId);
    persistAutoProgress();
  }

  function transferItemToSpecial(itemId: string): void {
    if (!state.value) return;
    state.value = engine.transferItemToSpecial(state.value, itemId);
    persistAutoProgress();
  }

  function consumePotion(itemId = 'healing-potion'): void {
    if (!state.value) return;
    state.value = engine.consumePotion(state.value, itemId);
    persistAutoProgress();
  }

  function consumeMeal(wilderness = false): void {
    if (!state.value) return;
    state.value = engine.consumeMeal(state.value, wilderness);
    persistAutoProgress();
  }

  function saveToSlot(slotId: string, slotName: string): GameSave | null {
    if (!state.value) return null;
    const saved = engine.saveToSlot(state.value, slotId, slotName);
    refreshSaves();
    return saved;
  }

  function canRestoreSave(save: GameSave): boolean {
    return storage.canRestoreSave(save);
  }

  function loadSave(slotId: string): boolean {
    const save = storage.getSave(slotId);
    if (!save) {
      errorMessage.value = 'Save slot was not found.';
      return false;
    }
    const adventure = adventures.value.find((a) => a.id === save.adventureId);
    if (!adventure) {
      errorMessage.value = `Adventure "${save.adventureTitle}" is not loaded.`;
      return false;
    }
    if (!storage.canRestoreSave(save)) {
      errorMessage.value =
        'This Hard mode character is permanently dead and cannot be restored.';
      return false;
    }
    state.value = engine.loadFromSave(save, adventure);
    setActiveSessionSlot(save.slotId);
    errorMessage.value = null;
    return true;
  }

  function deleteSave(slotId: string): void {
    storage.deleteSave(slotId);
    refreshSaves();
  }

  function exitToMenu(): void {
    state.value = null;
    setActiveSessionSlot(null);
    errorMessage.value = null;
  }

  return {
    adventures,
    adventureSummaries,
    selectedAdventureId,
    selectedAdventure,
    state,
    currentNode,
    evaluatedChoices,
    evaluatedInteractionOptions,
    canGoBack,
    saves,
    restorableSaves,
    mostRecentRestorableSave,
    completedSaves,
    diceHistory,
    errorMessage,
    initAdventures,
    refreshSaves,
    selectAdventure,
    importAdventureJsonText,
    importBrowserAdventure,
    startNewAdventure,
    continueWithCompletedCharacter,
    chooseOption,
    resolveInteraction,
    goBack,
    resolveDiceCheck,
    rollManualDie,
    rollManualTable,
    fightRound,
    evadeCombat,
    equipItem,
    unequipItem,
    removeItem,
    transferItemToSpecial,
    consumePotion,
    consumeMeal,
    saveToSlot,
    canRestoreSave,
    loadSave,
    deleteSave,
    exitToMenu,
  };
});
