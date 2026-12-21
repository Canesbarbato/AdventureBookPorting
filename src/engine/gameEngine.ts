import { completeAdventureForCharacter } from '@/engine/characterCreation';
import {
  applyEnemyMindblast,
  canEvadeCombat,
  evadeCombatRound,
  initCombatState,
  resolveCombatRound,
} from '@/engine/combat';
import { evaluateConditions } from '@/engine/conditions';
import { applyEffects } from '@/engine/effects';
import {
  addItemToCharacter,
  cloneCharacter,
  consumeMealFromInventory,
  consumePotionFromInventory,
  equipSpecialOrArmor,
  listInventoryAtLocation,
  removeItemFromCharacter,
  resolveItemDef,
  transferBackpackToSpecial,
  unequipItem,
} from '@/engine/inventory';
import type {
  EffectApplicationResult,
  EffectResolution,
} from '@/engine/effects';
import type { DiceService } from '@/services/dice';
import type { SaveStorageService } from '@/services/storage';
import type {
  Adventure,
  Character,
  Choice,
  Condition,
  DiceRollRecord,
  Effect,
  EngineState,
  GameSave,
  InteractionOption,
  ResolvedDiceCheck,
  StoryNode,
} from '@/types/game';
import { getRuleProfile } from '@/rules/profiles';

export interface EvaluatedChoice {
  choice: Choice;
  available: boolean;
  disabledReason?: string;
}

export interface EvaluatedInteractionOption {
  option: InteractionOption;
  available: boolean;
  disabledReason?: string;
}

export interface InteractionResolution extends EffectResolution {
  optionId?: string;
  optionIds?: string[];
  cancel?: boolean;
}

export class GameEngine {
  private readonly dice: DiceService;
  private readonly storage: SaveStorageService;
  private readonly now: () => string;
  private readonly previousStates = new WeakMap<EngineState, EngineState>();

  constructor(
    dice: DiceService,
    storage: SaveStorageService,
    now: () => string = () => new Date().toISOString(),
  ) {
    this.dice = dice;
    this.storage = storage;
    this.now = now;
  }

  startAdventure(adventure: Adventure, character: Character): EngineState {
    const freshChar = cloneCharacter(character);
    const previousProfileId = freshChar.ruleProfileId;
    const ruleProfile = getRuleProfile(
      adventure.ruleProfileId ?? character.ruleProfileId ?? 'lone-wolf-kai',
    );
    freshChar.ruleProfileId = ruleProfile.id;
    freshChar.status = 'alive';
    freshChar.deathTimestamp = undefined;
    if (
      ruleProfile.id === 'lone-wolf-magnakai' &&
      previousProfileId !== 'lone-wolf-magnakai' &&
      ruleProfile.settings.startingRank
    ) {
      freshChar.rank = ruleProfile.settings.startingRank;
    }

    const initialState: EngineState = {
      adventure,
      currentNodeId: adventure.startingNode,
      character: freshChar,
      flags: {},
      combat: null,
      lastRoll: null,
      lastResolvedCheck: null,
      history: [],
      eventLog: [
        `Began "${adventure.title}" in ${freshChar.gameMode.toUpperCase()} mode using ${ruleProfile.name}.`,
      ],
      activeInteraction: null,
      pendingInteractions: [],
      lastInteractionMessage: null,
    };

    return this.enterNode(initialState, adventure.startingNode);
  }

  getCurrentNode(state: EngineState): StoryNode {
    const node = state.adventure.nodes[state.currentNodeId];
    if (!node) {
      throw new Error(`Story node "${state.currentNodeId}" not found.`);
    }
    return node;
  }

  canGoBack(state: EngineState): boolean {
    if (state.character.gameMode === 'hard' && state.character.status === 'dead') {
      return false;
    }
    return this.previousStates.has(state);
  }

  goBack(state: EngineState): EngineState | null {
    if (!this.canGoBack(state)) return null;
    return this.previousStates.get(state) ?? null;
  }

  getEvaluatedChoices(state: EngineState): EvaluatedChoice[] {
    if (state.character.status !== 'alive') return [];
    if (state.activeInteraction) return [];
    if (state.combat && state.combat.status === 'active') return [];

    const node = this.getCurrentNode(state);
    const context = {
      character: state.character,
      flags: state.flags,
      combat: state.combat,
      lastRoll: state.lastRoll,
      itemCatalog: state.adventure.items,
    };
    return node.choices.map((choice) => {
      const available = evaluateConditions(choice.conditions, context);
      if (available) return { choice, available };
      const failed = choice.conditions?.find((condition) => !evaluateConditions([condition], context));
      return {
        choice,
        available,
        disabledReason: failed
          ? this.describeConditionFailure(failed, state)
          : choice.disabledHint ?? 'The requirements for this choice are not met.',
      };
    });
  }

  private describeConditionFailure(condition: Condition, state: EngineState): string {
    switch (condition.type) {
      case 'hasDiscipline':
        return `Requires the Kai Discipline: ${state.adventure.disciplines?.find((item) => item.id === condition.disciplineId)?.name ?? condition.disciplineId ?? 'unknown'}.`;
      case 'lacksDiscipline':
        return `Unavailable because you possess ${state.adventure.disciplines?.find((item) => item.id === condition.disciplineId)?.name ?? condition.disciplineId ?? 'this Discipline'}.`;
      case 'hasItem':
        return `Requires: ${resolveItemDef(condition.itemId ?? '', state.adventure.items).name}.`;
      case 'lacksItem':
        return `Unavailable while carrying: ${resolveItemDef(condition.itemId ?? '', state.adventure.items).name}.`;
      case 'minimumEndurance':
        return `Requires at least ${condition.value ?? 1} Endurance.`;
      case 'minimumGold':
        return `Requires at least ${condition.value ?? 1} Gold Crowns.`;
      case 'canCarry':
        return `No room to carry ${resolveItemDef(condition.itemId ?? '', state.adventure.items).name}.`;
      case 'flagSet':
        return 'Requires a story condition that has not been met yet.';
      case 'flagUnset':
        return 'Unavailable because a story condition is already active.';
      case 'adventureCompleted':
        return 'Requires a completed previous adventure.';
      case 'combatState':
        return 'Only available in the required combat state.';
      case 'rollRange':
        return `Requires a roll between ${condition.min ?? 0} and ${condition.max ?? 9}.`;
      default:
        return 'The requirements for this choice are not met.';
    }
  }

  getInteractionOptions(state: EngineState): EvaluatedInteractionOption[] {
    const interaction = state.activeInteraction;
    if (!interaction || interaction.type !== 'itemChoice') return [];
    return (interaction.options ?? []).map((option) => {
      const context = {
        character: state.character,
        flags: state.flags,
        combat: state.combat,
        lastRoll: state.lastRoll,
        itemCatalog: state.adventure.items,
      };
      const available = evaluateConditions(option.conditions, context);
      if (available) return { option, available };
      const failedCapacity = option.conditions?.find(
        (condition) =>
          condition.type === 'canCarry' &&
          !evaluateConditions([condition], context),
      );
      const disabledReason = failedCapacity?.itemId
        ? `Not enough space to carry ${resolveItemDef(failedCapacity.itemId, state.adventure.items).name}.`
        : option.disabledHint ?? 'The requirements for this option are not met.';
      return { option, available, disabledReason };
    });
  }

  chooseOption(state: EngineState, choiceId: string): EngineState {
    if (state.character.status !== 'alive') {
      throw new Error('Cannot choose an option when the adventure has ended.');
    }
    if (state.combat && state.combat.status === 'active') {
      throw new Error('Cannot navigate while combat is active.');
    }
    if (state.activeInteraction) {
      throw new Error('Resolve the active interaction before continuing.');
    }

    const node = this.getCurrentNode(state);
    const choice = node.choices.find((c) => c.id === choiceId);
    if (!choice) {
      throw new Error(`Choice "${choiceId}" not found on node "${node.id}".`);
    }

    const available = evaluateConditions(choice.conditions, {
      character: state.character,
      flags: state.flags,
      combat: state.combat,
      lastRoll: state.lastRoll,
      itemCatalog: state.adventure.items,
    });
    if (!available) {
      throw new Error(`Choice "${choice.label}" conditions are not met.`);
    }

    let nextState = state;
    if (choice.effects && choice.effects.length > 0) {
      const res = applyEffects(
        choice.effects,
        nextState.character,
        nextState.flags,
        nextState.adventure.items,
      );
      nextState = this.applyEffectResult(nextState, res);
      if (nextState.character.status === 'dead') {
        return this.recordPreviousState(this.markDeath(nextState), state);
      }
      if (res.adventureEnded || nextState.character.status === 'completed') {
        return this.recordPreviousState(this.markVictory(nextState), state);
      }
    }

    nextState = this.healAfterNonCombatSection(nextState, node);
    return this.recordPreviousState(this.enterNode(nextState, choice.target), state);
  }

  resolveInteraction(
    state: EngineState,
    resolution: InteractionResolution,
  ): { state: EngineState; errors: string[] } {
    if (state.character.status !== 'alive') {
      return { state, errors: ['The character cannot resolve an interaction now.'] };
    }
    const interaction = state.activeInteraction;
    if (!interaction) {
      return { state, errors: ['There is no active interaction to resolve.'] };
    }
    if (resolution.cancel) {
      if (!interaction.cancelAllowed) {
        return { state, errors: ['This interaction cannot be cancelled.'] };
      }
      return {
        state: this.finishInteraction(state, `Skipped: ${interaction.prompt}`, state),
        errors: [],
      };
    }

    let effects: Effect[] = [];
    let confirmation: string;
    if (interaction.type === 'itemChoice') {
      const optionIds =
        resolution.optionIds ??
        (resolution.optionId ? [resolution.optionId] : []);
      if (
        optionIds.length === 0 ||
        (interaction.selectionMode === 'single' && optionIds.length !== 1)
      ) {
        return { state, errors: ['Choose an available option first.'] };
      }
      const selectedOptionIds = new Set(optionIds);
      const options = (interaction.options ?? []).filter((option) =>
        selectedOptionIds.has(option.id),
      );
      if (options.length !== optionIds.length || selectedOptionIds.size !== optionIds.length) {
        return { state, errors: ['The selected interaction option does not exist.'] };
      }
      for (const option of options) {
        const available = evaluateConditions(option.conditions, {
          character: state.character,
          flags: state.flags,
          combat: state.combat,
          lastRoll: state.lastRoll,
          itemCatalog: state.adventure.items,
        });
        if (!available) {
          return {
            state,
            errors: [
              this.getInteractionOptions(state).find(
                (entry) => entry.option.id === option.id,
              )?.disabledReason ?? 'The requirements for this option are not met.',
            ],
          };
        }
      }
      effects = options.flatMap((option) => option.effects);
      confirmation = `Resolved: ${options.map((option) => option.label).join(', ')}.`;
    } else {
      const source = interaction.source;
      if (!source) {
        return { state, errors: ['This item selection has no inventory location.'] };
      }
      if (
        !interaction.effects?.length ||
        !interaction.effects.some((effect) => effect.type === 'removeSelectedItem')
      ) {
        return {
          state,
          errors: ['This item selection has no selected-item removal effect.'],
        };
      }
      const sourceItems = listInventoryAtLocation(state.character, source);
      if (resolution.selectedItemId) {
        if (!sourceItems.some((entry) => entry.itemId === resolution.selectedItemId)) {
          return { state, errors: ['That item is not available in the selected location.'] };
        }
        confirmation = `Removed ${resolveItemDef(
          resolution.selectedItemId,
          state.adventure.items,
        ).name} from ${source}.`;
      } else if (sourceItems.length === 0) {
        effects = (interaction.effects ?? []).filter(
          (effect) => effect.type !== 'removeSelectedItem',
        );
        confirmation = `Resolved: no items were available in ${source}.`;
      } else {
        return { state, errors: ['Select an item before confirming.'] };
      }
      if (resolution.selectedItemId) {
        effects = interaction.effects ?? [];
      }
    }

    const result = applyEffects(
      effects,
      state.character,
      state.flags,
      state.adventure.items,
      resolution,
    );
    if (result.errors.length > 0) {
      return { state, errors: result.errors };
    }
    const withEffects = this.applyEffectResult(state, result);
    const finished = this.finishInteraction(withEffects, confirmation, state);
    if (finished.character.status === 'dead') {
      return {
        state: this.recordPreviousState(this.markDeath(finished), state),
        errors: [],
      };
    }
    if (result.adventureEnded || finished.character.status === 'completed') {
      return {
        state: this.recordPreviousState(this.markVictory(finished), state),
        errors: [],
      };
    }
    return {
      state: finished,
      errors: [],
    };
  }

  resolveNodeDiceCheck(state: EngineState): {
    state: EngineState;
    roll: DiceRollRecord;
    matchedTarget: string | null;
  } {
    if (state.character.status !== 'alive') {
      throw new Error('Cannot roll dice check when character is not alive.');
    }
    if (state.activeInteraction) {
      throw new Error('Resolve the active interaction before rolling.');
    }
    const node = this.getCurrentNode(state);
    if (!node.diceCheck) {
      throw new Error(`Node "${node.id}" has no dice check.`);
    }

    const roll =
      node.diceCheck.rollType === 'die'
        ? this.dice.rollDie(6, node.diceCheck.prompt)
        : this.dice.rollRandomTable(0, 9, node.diceCheck.prompt);

    const outcome = node.diceCheck.outcomes.find(
      (o) => roll.value >= o.min && roll.value <= o.max,
    );

    let nextState: EngineState = {
      ...state,
      lastRoll: roll,
      lastResolvedCheck: null,
      eventLog: [
        ...state.eventLog,
        `Random Roll (${node.diceCheck.prompt}): ${roll.value}.`,
      ],
    };

    const resolvedCheck: ResolvedDiceCheck = {
      prompt: node.diceCheck.prompt,
      roll,
      outcomeLabel: outcome?.label,
      outcomeMin: outcome?.min,
      outcomeMax: outcome?.max,
      targetNodeId: outcome?.target,
      fromNodeId: node.id,
    };

    if (!outcome) {
      return {
        state: this.recordPreviousState({ ...nextState, lastResolvedCheck: resolvedCheck }, state),
        roll,
        matchedTarget: null,
      };
    }

    nextState = {
      ...nextState,
      lastResolvedCheck: resolvedCheck,
      eventLog: [...nextState.eventLog, `Outcome: ${outcome.label}`],
    };

    if (outcome.effects && outcome.effects.length > 0) {
      const res = applyEffects(
        outcome.effects,
        nextState.character,
        nextState.flags,
        nextState.adventure.items,
      );
      nextState = this.applyEffectResult(nextState, res);
      if (nextState.character.status === 'dead') {
        return {
          state: this.recordPreviousState(this.markDeath(nextState), state),
          roll,
          matchedTarget: outcome.target,
        };
      }
      if (res.adventureEnded || nextState.character.status === 'completed') {
        return {
          state: this.recordPreviousState(this.markVictory(nextState), state),
          roll,
          matchedTarget: outcome.target,
        };
      }
    }

    nextState = this.healAfterNonCombatSection(nextState, node);
    nextState = { ...this.enterNode(nextState, outcome.target), lastResolvedCheck: resolvedCheck };
    return {
      state: this.recordPreviousState(nextState, state),
      roll,
      matchedTarget: outcome.target,
    };
  }

  fightCombatRound(state: EngineState, usePsiSurge = false): EngineState {
    if (state.activeInteraction) {
      throw new Error('Resolve the active interaction before fighting.');
    }
    if (state.character.status !== 'alive' || !state.combat || state.combat.status !== 'active') {
      throw new Error('No active combat encounter.');
    }

    const resolution = resolveCombatRound(state.combat, state.character, this.dice, {
      usePsiSurge,
    });
    const nextState: EngineState = {
      ...state,
      combat: resolution.combat,
      character: resolution.character,
      lastRoll: this.dice.getLastRoll(),
      eventLog: [...state.eventLog, resolution.roundRecord.summary],
    };

    if (resolution.combat.status === 'defeat') {
      if (resolution.combat.defeatTargetNodeId) {
        return this.recordPreviousState(
          this.enterNode(
            { ...nextState, combat: null },
            resolution.combat.defeatTargetNodeId,
          ),
          state,
        );
      }
      return this.recordPreviousState(
        this.markDeath({ ...nextState, combat: null }),
        state,
      );
    }

    if (resolution.combat.status === 'victory') {
      const [nextEnemy, ...remainingEnemies] = resolution.combat.remainingEnemies ?? [];
      if (nextEnemy) {
        const freshCombat = initCombatState({
          enemy: nextEnemy,
          subsequentEnemies: remainingEnemies,
          victoryTarget: resolution.combat.victoryTargetNodeId,
          ...(resolution.combat.defeatTargetNodeId ? { defeatTarget: resolution.combat.defeatTargetNodeId } : {}),
          evasionAllowed: resolution.combat.evasionAllowed,
          ...(resolution.combat.evasionTargetNodeId ? { evasionTarget: resolution.combat.evasionTargetNodeId } : {}),
          evasionAfterRounds: resolution.combat.evasionAfterRounds,
        }, resolution.character);
        return this.recordPreviousState({
          ...nextState,
          combat: { ...freshCombat, history: resolution.combat.history },
          eventLog: [...nextState.eventLog, `Defeated ${resolution.combat.enemy.name}. ${nextEnemy.name} attacks next.`],
        }, state);
      }
      return this.recordPreviousState(
        this.enterNode(
          { ...nextState, combat: null },
          resolution.combat.victoryTargetNodeId,
        ),
        state,
      );
    }

    return this.recordPreviousState(nextState, state);
  }

  evadeCombat(state: EngineState, usePsiSurge = false): EngineState {
    if (state.activeInteraction) {
      throw new Error('Resolve the active interaction before evading.');
    }
    if (!canEvadeCombat(state.combat)) {
      throw new Error('Cannot evade from this combat right now.');
    }

    const resolution = evadeCombatRound(state.combat!, state.character, this.dice, {
      usePsiSurge,
    });
    const nextState: EngineState = {
      ...state,
      combat: resolution.combat,
      character: resolution.character,
      lastRoll: this.dice.getLastRoll(),
      eventLog: [...state.eventLog, resolution.roundRecord.summary],
    };

    if (resolution.combat.status === 'defeat') {
      if (resolution.combat.defeatTargetNodeId) {
        return this.recordPreviousState(
          this.enterNode(
            { ...nextState, combat: null },
            resolution.combat.defeatTargetNodeId,
          ),
          state,
        );
      }
      return this.recordPreviousState(
        this.markDeath({ ...nextState, combat: null }),
        state,
      );
    }

    const target = resolution.combat.evasionTargetNodeId!;
    return this.recordPreviousState(
      this.enterNode({ ...nextState, combat: null }, target),
      state,
    );
  }

  addItem(state: EngineState, itemId: string, quantity = 1): EngineState {
    const res = addItemToCharacter(
      state.character,
      itemId,
      quantity,
      state.adventure.items,
    );
    return this.recordPreviousState({
      ...state,
      character: res.character,
      eventLog: [...state.eventLog, res.message],
    }, state);
  }

  removeItem(state: EngineState, itemId: string, quantity = 1): EngineState {
    const res = removeItemFromCharacter(
      state.character,
      itemId,
      quantity,
      state.adventure.items,
    );
    return this.recordPreviousState({
      ...state,
      character: res.character,
      eventLog: [...state.eventLog, res.message],
    }, state);
  }

  equipItem(state: EngineState, itemId: string): EngineState {
    const res = equipSpecialOrArmor(state.character, itemId, state.adventure.items);
    return this.recordPreviousState({
      ...state,
      character: res.character,
      eventLog: [...state.eventLog, res.message],
    }, state);
  }

  unequipItem(state: EngineState, itemId: string): EngineState {
    const res = unequipItem(state.character, itemId, state.adventure.items);
    return this.recordPreviousState({
      ...state,
      character: res.character,
      eventLog: [...state.eventLog, res.message],
    }, state);
  }

  transferItemToSpecial(state: EngineState, itemId: string): EngineState {
    const res = transferBackpackToSpecial(
      state.character,
      itemId,
      state.adventure.items,
    );
    return this.recordPreviousState({
      ...state,
      character: res.character,
      eventLog: [...state.eventLog, res.message],
    }, state);
  }

  consumePotion(state: EngineState, itemId = 'healing-potion'): EngineState {
    if (state.character.status !== 'alive') return state;
    const res = consumePotionFromInventory(
      state.character,
      itemId,
      state.adventure.items,
    );
    return this.recordPreviousState({
      ...state,
      character: res.character,
      eventLog: [...state.eventLog, res.message],
    }, state);
  }

  consumeMeal(state: EngineState, wilderness = false): EngineState {
    if (state.character.status !== 'alive') return state;
    const res = consumeMealFromInventory(state.character, {
      wilderness,
      healAmount: 0,
    });
    return this.recordPreviousState({
      ...state,
      character: res.character,
      eventLog: [...state.eventLog, res.message],
    }, state);
  }

  recordManualRoll(state: EngineState, roll: DiceRollRecord): EngineState {
    return this.recordPreviousState({ ...state, lastRoll: roll }, state);
  }

  saveToSlot(state: EngineState, slotId: string, slotName: string): GameSave {
    if (state.character.gameMode === 'hard' && state.character.status === 'dead') {
      throw new Error('Cannot save a permanently dead Hard-mode character.');
    }
    const existing = this.storage.getSave(slotId);
    const now = this.now();
    const payload: GameSave = {
      slotId,
      slotName,
      adventureId: state.adventure.id,
      adventureTitle: state.adventure.title,
      currentNodeId: state.currentNodeId,
      character: state.character,
      flags: state.flags,
      combat: state.combat,
      lastRoll: state.lastRoll,
      lastResolvedCheck: state.lastResolvedCheck,
      history: state.history,
      activeInteraction: state.activeInteraction,
      pendingInteractions: state.pendingInteractions,
      lastInteractionMessage: state.lastInteractionMessage,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    return this.storage.saveGame(payload);
  }

  loadFromSave(save: GameSave, adventure: Adventure): EngineState {
    if (save.adventureId !== adventure.id) {
      throw new Error(
        `Save belongs to adventure "${save.adventureId}", not "${adventure.id}".`,
      );
    }
    if (!this.storage.canRestoreSave(save)) {
      throw new Error(
        `Save "${save.slotName}" cannot be restored because this Hard-mode character is permanently dead.`,
      );
    }

    return {
      adventure,
      currentNodeId: save.currentNodeId,
      character: cloneCharacter(save.character),
      flags: { ...save.flags },
      combat: save.combat ? { ...save.combat } : null,
      lastRoll: save.lastRoll,
      lastResolvedCheck: save.lastResolvedCheck ?? null,
      history: [...save.history],
      eventLog: [`Loaded save "${save.slotName}".`],
      activeInteraction:
        save.activeInteraction !== undefined
          ? save.activeInteraction
          : adventure.nodes[save.currentNodeId]?.interactions?.[0] ?? null,
      pendingInteractions:
        save.pendingInteractions ??
        (save.activeInteraction === undefined
          ? adventure.nodes[save.currentNodeId]?.interactions?.slice(1) ?? []
          : []),
      lastInteractionMessage: save.lastInteractionMessage ?? null,
    };
  }

  private enterNode(
    state: EngineState,
    targetNodeId: string,
  ): EngineState {
    const node = state.adventure.nodes[targetNodeId];
    if (!node) {
      throw new Error(`Target story node "${targetNodeId}" does not exist.`);
    }

    let nextState: EngineState = {
      ...state,
      currentNodeId: targetNodeId,
      history: [...state.history, targetNodeId],
      combat: state.combat,
      activeInteraction: node.interactions?.[0] ?? null,
      pendingInteractions: node.interactions?.slice(1) ?? [],
      lastInteractionMessage: null,
      lastResolvedCheck: null,
    };
    let evasionOverride: boolean | undefined;

    if (node.mindblastAttackDamage && node.mindblastAttackDamage > 0) {
      const mb = applyEnemyMindblast(nextState.character, node.mindblastAttackDamage);
      nextState = {
        ...nextState,
        character: mb.character,
        eventLog: [
          ...nextState.eventLog,
          mb.blockedByMindshield
            ? 'Mindshield or Psi-screen protected you from the enemy Mindblast!'
            : `Enemy Mindblast dealt ${mb.damageTaken} Endurance damage.`,
        ],
      };
      if (nextState.character.status === 'dead') {
        return this.markDeath(nextState);
      }
    }

    const nodeEffects =
      node.effects && node.effects.length > 0
        ? node.effects
        : node.automaticEffects;
    if (nodeEffects && nodeEffects.length > 0) {
      const res = applyEffects(
        nodeEffects,
        nextState.character,
        nextState.flags,
        nextState.adventure.items,
      );
      nextState = this.applyEffectResult(nextState, res);
      evasionOverride = res.evasionOverride;
      if (nextState.character.status === 'dead') {
        return this.markDeath(nextState);
      }
      if (res.adventureEnded || nextState.character.status === 'completed') {
        return this.markVictory(nextState);
      }
    }

    if (node.ending === 'death' || nextState.character.endurance.current <= 0) {
      return this.markDeath(nextState);
    }

    if (node.ending === 'victory') {
      return this.markVictory(nextState);
    }

    if (node.combat && !nextState.combat) {
      const combat = initCombatState(node.combat, nextState.character);
      if (evasionOverride !== undefined) {
        combat.evasionAllowed = evasionOverride;
      }
      nextState = {
        ...nextState,
        combat,
        eventLog: [
          ...nextState.eventLog,
          `Combat started vs ${combat.enemy.name} (CS ${combat.enemy.combatSkill}, END ${combat.enemy.endurance}).`,
        ],
      };
    }

    return nextState;
  }

  private recordPreviousState(
    nextState: EngineState,
    previousState: EngineState,
  ): EngineState {
    if (
      nextState.character.gameMode === 'hard' &&
      nextState.character.status === 'dead'
    ) {
      return nextState;
    }
    this.previousStates.set(nextState, previousState);
    return nextState;
  }

  private applyEffectResult(
    state: EngineState,
    result: EffectApplicationResult,
  ): EngineState {
    let combat =
      result.combatOverride !== undefined ? result.combatOverride : state.combat;
    if (combat && result.evasionOverride !== undefined) {
      combat = { ...combat, evasionAllowed: result.evasionOverride };
    }
    const combatStarted =
      result.combatOverride && result.combatOverride.status === 'active'
        ? [
            `Combat started vs ${result.combatOverride.enemy.name} (CS ${result.combatOverride.enemy.combatSkill}, END ${result.combatOverride.enemy.endurance}).`,
          ]
        : [];

    return {
      ...state,
      character: result.character,
      flags: result.flags,
      combat,
      eventLog: [
        ...state.eventLog,
        ...result.logs,
        ...result.errors.map((error) => `Effect not applied: ${error}`),
        ...combatStarted,
      ],
    };
  }

  private finishInteraction(
    state: EngineState,
    message: string,
    previousState: EngineState = state,
  ): EngineState {
    const [activeInteraction = null, ...pendingInteractions] =
      state.pendingInteractions;
    const nextState: EngineState = {
      ...state,
      activeInteraction,
      pendingInteractions,
      lastInteractionMessage: message,
      eventLog: [...state.eventLog, message],
    };
    return this.recordPreviousState(nextState, previousState);
  }

  private healAfterNonCombatSection(state: EngineState, node: StoryNode): EngineState {
    if (
      node.combat ||
      node.ending === 'death' ||
      state.character.status !== 'alive' ||
      !(
        state.character.disciplines.includes('healing') ||
        state.character.disciplines.includes('magnakai-curing')
      ) ||
      state.character.endurance.current >= state.character.endurance.maximum
    ) {
      return state;
    }

    const character = cloneCharacter(state.character);
    character.endurance.current = Math.min(
      character.endurance.maximum,
      character.endurance.current + 1,
    );
    return {
      ...state,
      character,
      eventLog: [
        ...state.eventLog,
        `Healing restored +1 Endurance (${character.endurance.current}/${character.endurance.maximum}).`,
      ],
    };
  }

  private markVictory(state: EngineState): EngineState {
    const completedChar = completeAdventureForCharacter(
      state.character,
      state.adventure.id,
    );
    return {
      ...state,
      combat: null,
      activeInteraction: null,
      pendingInteractions: [],
      character: completedChar,
      eventLog: [
        ...state.eventLog,
        `Completed "${state.adventure.title}"! Promoted to ${completedChar.rank} (+1 Kai Discipline unlocked).`,
      ],
    };
  }

  private markDeath(state: EngineState): EngineState {
    const deathTs = this.now();
    const isHard = state.character.gameMode === 'hard';
    if (isHard) {
      this.storage.markCharacterPermanentlyDead(state.character.id, deathTs);
    }

    const deadChar = cloneCharacter(state.character);
    deadChar.endurance.current = 0;
    deadChar.status = 'dead';
    deadChar.deathTimestamp = deathTs;

    return {
      ...state,
      combat: null,
      activeInteraction: null,
      pendingInteractions: [],
      character: deadChar,
      eventLog: [
        ...state.eventLog,
        isHard
          ? `${deadChar.name} died in Hard mode. Character is permanently dead.`
          : `${deadChar.name} died. Reload a saved game to continue.`,
      ],
    };
  }
}
