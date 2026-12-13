import { describe, expect, it } from 'vitest';
import { GameEngine } from '@/engine/gameEngine';
import { createOutcomeRng, DiceService } from '@/services/dice';
import { SaveStorageService, type StorageLike } from '@/services/storage';
import type { Adventure, Interaction, StoryNode } from '@/types/game';
import { createTestCharacter } from './helpers';

class MemoryStorage implements StorageLike {
  private readonly data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

function adventure(nodes: Record<string, StoryNode>): Adventure {
  return {
    id: 'interaction-test',
    title: 'Interaction Test',
    version: '1.0',
    summary: 'Synthetic interaction rules test.',
    startingNode: 'start',
    nodes,
  };
}

function startNode(interactions: Interaction[]): StoryNode {
  return {
    id: 'start',
    title: 'Starting Section',
    text: ['A synthetic passage.'],
    choices: [{ id: 'continue', label: 'Continue', target: 'next' }],
    effects: [{ type: 'addItem', itemId: 'healing-potion', quantity: 1, location: 'backpack' }],
    interactions,
  };
}

describe('Parsed story interactions', () => {
  it('applies node effects and blocks story choices until an item choice is resolved', () => {
    const engine = new GameEngine(
      new DiceService(),
      new SaveStorageService(new MemoryStorage()),
    );
    const interaction: Interaction = {
      id: 'take-weapon',
      type: 'itemChoice',
      prompt: 'Choose a weapon.',
      selectionMode: 'single',
      options: [
        {
          id: 'take-sword',
          label: 'Take the Sword',
          conditions: [{ type: 'canCarry', itemId: 'sword' }],
          effects: [
            { type: 'addItem', itemId: 'sword', quantity: 1, location: 'weapons' },
          ],
        },
        { id: 'leave', label: 'Leave it', effects: [] },
      ],
    };
    const data = adventure({
      start: startNode([interaction]),
      next: { id: 'next', title: 'Next', text: ['Next.'], choices: [] },
    });
    const character = createTestCharacter();
    character.inventory.weapons = ['axe'];
    const state = engine.startAdventure(data, character);

    expect(state.character.inventory.backpack).toContainEqual({
      itemId: 'healing-potion',
      quantity: 1,
    });
    expect(state.activeInteraction?.id).toBe('take-weapon');
    expect(engine.getEvaluatedChoices(state)).toEqual([]);
    expect(() => engine.chooseOption(state, 'continue')).toThrow(/active interaction/);

    const resolved = engine.resolveInteraction(state, { optionId: 'take-sword' });
    expect(resolved.errors).toEqual([]);
    expect(resolved.state.character.inventory.weapons).toContain('sword');
    expect(resolved.state.activeInteraction).toBeNull();
    expect(resolved.state.lastInteractionMessage).toBe('Resolved: Take the Sword.');
    expect(engine.getEvaluatedChoices(resolved.state)).toHaveLength(1);
  });

  it('validates capacity at resolution time and leaves inventory unchanged on failure', () => {
    const engine = new GameEngine(
      new DiceService(),
      new SaveStorageService(new MemoryStorage()),
    );
    const interaction: Interaction = {
      id: 'take-sword',
      type: 'itemChoice',
      prompt: 'Take a sword?',
      selectionMode: 'single',
      options: [
        {
          id: 'take',
          label: 'Take it',
          conditions: [{ type: 'canCarry', itemId: 'sword' }],
          effects: [{ type: 'addItem', itemId: 'sword', location: 'weapons', quantity: 1 }],
        },
      ],
    };
    const character = createTestCharacter();
    character.inventory.weapons = ['axe', 'mace'];
    const data = adventure({
      start: startNode([interaction]),
      next: { id: 'next', title: 'Next', text: ['Next.'], choices: [] },
    });
    const state = engine.startAdventure(data, character);

    expect(engine.getInteractionOptions(state)[0]).toMatchObject({
      available: false,
      disabledReason: expect.stringContaining('space'),
    });
    const result = engine.resolveInteraction(state, { optionId: 'take' });

    expect(result.errors).toEqual([
      expect.stringContaining('Not enough space to carry'),
    ]);
    expect(result.state.character.inventory.weapons).toEqual(['axe', 'mace']);
    expect(result.state.activeInteraction?.id).toBe('take-sword');
  });

  it('applies only the selected alternative and applies its shared Gold reward once', () => {
    const engine = new GameEngine(
      new DiceService(),
      new SaveStorageService(new MemoryStorage()),
    );
    const interaction: Interaction = {
      id: 'weapon-or-gold',
      type: 'itemChoice',
      prompt: 'Choose a reward.',
      selectionMode: 'single',
      options: [
        {
          id: 'take-spear',
          label: 'Take the Spear',
          effects: [
            { type: 'addGold', amount: 6 },
            { type: 'addItem', itemId: 'spear', location: 'weapons', quantity: 1 },
          ],
        },
        {
          id: 'take-dagger',
          label: 'Take the Dagger',
          effects: [
            { type: 'addGold', amount: 6 },
            { type: 'addItem', itemId: 'dagger', location: 'weapons', quantity: 1 },
          ],
        },
        { id: 'leave', label: 'Leave the reward', effects: [] },
      ],
    };
    const character = createTestCharacter();
    character.inventory.weapons = ['axe'];
    const data = adventure({
      start: startNode([interaction]),
      next: { id: 'next', title: 'Next', text: ['Next.'], choices: [] },
    });
    const state = engine.startAdventure(data, character);
    const result = engine.resolveInteraction(state, { optionId: 'take-dagger' });

    expect(result.errors).toEqual([]);
    expect(result.state.character.inventory.beltPouch.goldCrowns).toBe(11);
    expect(result.state.character.inventory.weapons).toEqual(['axe', 'dagger']);
    expect(result.state.character.inventory.weapons).not.toContain('spear');
  });

  it('allows selecting both items for a multiple-selection interaction', () => {
    const engine = new GameEngine(
      new DiceService(),
      new SaveStorageService(new MemoryStorage()),
    );
    const interaction: Interaction = {
      id: 'take-both',
      type: 'itemChoice',
      prompt: 'Take either or both weapons.',
      selectionMode: 'multiple',
      options: [
        {
          id: 'take-spear',
          label: 'Take the Spear',
          effects: [
            { type: 'addItem', itemId: 'spear', location: 'weapons', quantity: 1 },
          ],
        },
        {
          id: 'take-dagger',
          label: 'Take the Dagger',
          effects: [
            { type: 'addItem', itemId: 'dagger', location: 'weapons', quantity: 1 },
          ],
        },
      ],
    };
    const character = createTestCharacter();
    character.inventory.weapons = [];
    character.inventory.handCarried = [];
    const data = adventure({
      start: startNode([interaction]),
      next: { id: 'next', title: 'Next', text: ['Next.'], choices: [] },
    });
    const state = engine.startAdventure(data, character);
    const result = engine.resolveInteraction(state, {
      optionIds: ['take-dagger', 'take-spear'],
    });

    expect(result.errors).toEqual([]);
    expect(result.state.character.inventory.weapons).toEqual(['spear', 'dagger']);
  });

  it('removes one selected backpack item and saves the unresolved interaction for reload', () => {
    const engine = new GameEngine(
      new DiceService({ rng: createOutcomeRng([4], 0, 9) }),
      new SaveStorageService(new MemoryStorage()),
    );
    const interaction: Interaction = {
      id: 'stolen-item',
      type: 'itemSelection',
      prompt: 'One item is stolen from your Backpack.',
      selectionMode: 'single',
      source: 'backpack',
      effects: [
        { type: 'removeSelectedItem', location: 'backpack', quantity: 1 },
      ],
    };
    const character = createTestCharacter();
    character.inventory.backpack = [{ itemId: 'healing-potion', quantity: 2 }];
    character.inventory.meals = 0;
    const data = adventure({
      start: startNode([interaction]),
      next: { id: 'next', title: 'Next', text: ['Next.'], choices: [] },
    });
    const state = engine.startAdventure(data, character);
    const save = engine.saveToSlot(state, 'interaction-save', 'Before resolving');
    const loaded = engine.loadFromSave(save, data);

    expect(loaded.activeInteraction?.id).toBe('stolen-item');
    const result = engine.resolveInteraction(loaded, {
      selectedItemId: 'healing-potion',
    });

    expect(result.errors).toEqual([]);
    expect(result.state.character.inventory.backpack).toEqual([
      { itemId: 'healing-potion', quantity: 2 },
    ]);
    expect(result.state.lastInteractionMessage).toContain('Removed Healing Potion');

    const resolvedSave = engine.saveToSlot(
      result.state,
      'interaction-save',
      'After resolving',
    );
    const resolvedReload = engine.loadFromSave(resolvedSave, data);
    expect(resolvedReload.activeInteraction).toBeNull();
    expect(resolvedReload.lastInteractionMessage).toContain('Removed Healing Potion');
    expect(resolvedReload.character.inventory.backpack).toEqual([
      { itemId: 'healing-potion', quantity: 2 },
    ]);
  });

  it('requires explicit manual resolution for an unknown Gold amount', () => {
    const engine = new GameEngine(
      new DiceService(),
      new SaveStorageService(new MemoryStorage()),
    );
    const interaction: Interaction = {
      id: 'unknown-gold',
      type: 'itemChoice',
      prompt: 'Take the Gold?',
      selectionMode: 'single',
      reviewRequired: true,
      options: [
        {
          id: 'take-gold',
          label: 'Take the Gold',
          effects: [{ type: 'addGold', amount: null }],
        },
      ],
    };
    const data = adventure({
      start: startNode([interaction]),
      next: { id: 'next', title: 'Next', text: ['Next.'], choices: [] },
    });
    const state = engine.startAdventure(data, createTestCharacter());

    const unresolved = engine.resolveInteraction(state, { optionId: 'take-gold' });
    expect(unresolved.errors).toContain(
      'Gold amount needs review before this effect can be applied.',
    );
    expect(unresolved.state.character.inventory.beltPouch.goldCrowns).toBe(5);

    const resolved = engine.resolveInteraction(state, {
      optionId: 'take-gold',
      amountOverrides: { 0: 6 },
    });
    expect(resolved.errors).toEqual([]);
    expect(resolved.state.character.inventory.beltPouch.goldCrowns).toBe(11);
  });

  it('applies terminal interaction effects through character progression and death rules', () => {
    const storage = new SaveStorageService(new MemoryStorage());
    const engine = new GameEngine(new DiceService(), storage);
    const completionInteraction: Interaction = {
      id: 'complete',
      type: 'itemChoice',
      prompt: 'Complete the adventure?',
      selectionMode: 'single',
      options: [
        {
          id: 'finish',
          label: 'Finish',
          effects: [{ type: 'endAdventure' }],
        },
      ],
    };
    const completionAdventure = adventure({
      start: startNode([completionInteraction]),
      next: { id: 'next', title: 'Next', text: ['Next.'], choices: [] },
    });
    const completed = engine.resolveInteraction(
      engine.startAdventure(completionAdventure, createTestCharacter()),
      { optionId: 'finish' },
    );
    expect(completed.state.character.status).toBe('completed');
    expect(completed.state.character.progression.completedAdventures).toContain(
      completionAdventure.id,
    );
    expect(completed.state.character.progression.additionalDisciplinesAvailable).toBe(1);

    const deathInteraction: Interaction = {
      id: 'death',
      type: 'itemChoice',
      prompt: 'Resolve a fatal choice?',
      selectionMode: 'single',
      options: [
        {
          id: 'die',
          label: 'Accept the consequence',
          effects: [{ type: 'killCharacter' }],
        },
      ],
    };
    const deathAdventure = adventure({
      start: startNode([deathInteraction]),
      next: { id: 'next', title: 'Next', text: ['Next.'], choices: [] },
    });
    const hardStart = engine.startAdventure(
      deathAdventure,
      createTestCharacter({ id: 'hard-interaction-hero', gameMode: 'hard' }),
    );
    const hardSave = engine.saveToSlot(hardStart, 'hard-interaction', 'Before death');
    const dead = engine.resolveInteraction(hardStart, { optionId: 'die' }).state;

    expect(dead.character.status).toBe('dead');
    expect(engine.canGoBack(dead)).toBe(false);
    expect(storage.canRestoreSave(hardSave)).toBe(false);
  });
});
