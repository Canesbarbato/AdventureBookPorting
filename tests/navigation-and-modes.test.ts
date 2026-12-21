import { describe, expect, it } from 'vitest';
import { prepareCharacterForNextAdventure } from '@/engine/characterCreation';
import { GameEngine } from '@/engine/gameEngine';
import { createOutcomeRng, DiceService } from '@/services/dice';
import { SaveStorageService, type StorageLike } from '@/services/storage';
import type { Adventure, StoryNode } from '@/types/game';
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
    id: 'book-one-test',
    title: 'Synthetic Book One',
    version: '1.0',
    summary: 'Synthetic rules test.',
    startingNode: 'start',
    nodes,
  };
}

function startNode(choices: StoryNode['choices']): StoryNode {
  return {
    id: 'start',
    title: 'Starting Section',
    text: ['A safe place to begin.'],
    choices,
  };
}

describe('Adventure navigation and game modes', () => {
  it('fights every enemy before following the victory destination', () => {
    const engine = new GameEngine(
      new DiceService({ rng: createOutcomeRng([9, 9], 0, 9) }),
      new SaveStorageService(new MemoryStorage()),
    );
    const data = adventure({
      start: startNode([{ id: 'fight', label: 'Fight', target: 'combat' }]),
      combat: {
        id: 'combat', title: 'Two foes', text: ['Fight in order.'], choices: [],
        combat: {
          enemy: { id: 'first', name: 'First', combatSkill: 1, endurance: 1 },
          subsequentEnemies: [{ id: 'second', name: 'Second', combatSkill: 1, endurance: 1 }],
          victoryTarget: 'end',
        },
      },
      end: { id: 'end', title: 'End', text: ['Won.'], choices: [], ending: 'victory' },
    });
    const entered = engine.chooseOption(engine.startAdventure(data, createTestCharacter()), 'fight');
    const afterFirst = engine.fightCombatRound(entered);
    expect(afterFirst.currentNodeId).toBe('combat');
    expect(afterFirst.combat?.enemy.id).toBe('second');
    expect(afterFirst.combat?.status).toBe('active');
    const afterSecond = engine.fightCombatRound(afterFirst);
    expect(afterSecond.currentNodeId).toBe('end');
    expect(afterSecond.combat).toBeNull();
  });
  it('heals after leaving a non-combat section, even when the next section starts combat', () => {
    const engine = new GameEngine(
      new DiceService(),
      new SaveStorageService(new MemoryStorage()),
    );
    const character = createTestCharacter({
      disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindshield'],
    });
    character.endurance.current = 10;
    const data = adventure({
      start: startNode([{ id: 'fight', label: 'Fight', target: 'combat' }]),
      combat: {
        id: 'combat',
        title: 'Combat Section',
        text: ['An enemy appears.'],
        choices: [],
        combat: {
          enemy: { id: 'enemy', name: 'Enemy', combatSkill: 10, endurance: 10 },
          victoryTarget: 'finish',
        },
      },
      finish: {
        id: 'finish',
        title: 'Finish',
        text: ['The enemy is defeated.'],
        choices: [],
      },
    });
    const state = engine.startAdventure(data, character);
    const next = engine.chooseOption(state, 'fight');

    expect(next.character.endurance.current).toBe(11);
    expect(next.combat?.status).toBe('active');
  });

  it('allows Standard mode to reload a checkpoint after death', () => {
    const storage = new SaveStorageService(new MemoryStorage());
    const engine = new GameEngine(new DiceService(), storage);
    const data = adventure({
      start: startNode([{ id: 'die', label: 'Continue', target: 'death' }]),
      death: {
        id: 'death',
        title: 'Death',
        text: ['The journey ends.'],
        choices: [],
        ending: 'death',
      },
    });
    const initial = engine.startAdventure(data, createTestCharacter());
    const save = engine.saveToSlot(initial, 'standard-checkpoint', 'Before danger');
    const dead = engine.chooseOption(initial, 'die');

    expect(dead.character.status).toBe('dead');
    expect(storage.canRestoreSave(save)).toBe(true);
    expect(engine.loadFromSave(save, data).character.status).toBe('alive');
    expect(engine.canGoBack(dead)).toBe(true);
    expect(engine.goBack(dead)?.character.status).toBe('alive');
  });

  it('permanently blocks earlier saves after Hard-mode death', () => {
    const storage = new SaveStorageService(new MemoryStorage());
    const engine = new GameEngine(new DiceService(), storage);
    const data = adventure({
      start: startNode([{ id: 'die', label: 'Continue', target: 'death' }]),
      death: {
        id: 'death',
        title: 'Death',
        text: ['The journey ends.'],
        choices: [],
        ending: 'death',
      },
    });
    const initial = engine.startAdventure(
      data,
      createTestCharacter({ id: 'hard-hero', gameMode: 'hard' }),
    );
    const save = engine.saveToSlot(initial, 'hard-checkpoint', 'Before danger');
    const dead = engine.chooseOption(initial, 'die');
    const stored = storage.getSave(save.slotId);

    expect(dead.character.status).toBe('dead');
    expect(engine.canGoBack(dead)).toBe(false);
    expect(stored).not.toBeNull();
    expect(storage.canRestoreSave(stored!)).toBe(false);
    expect(() => engine.loadFromSave(stored!, data)).toThrow(/permanently dead/);
    expect(() => engine.saveToSlot(dead, 'after-death', 'After death')).toThrow();
  });

  it('backs up one step and restores automatic item effects', () => {
    const engine = new GameEngine(new DiceService(), new SaveStorageService(new MemoryStorage()));
    const data = adventure({
      start: startNode([{ id: 'continue', label: 'Continue', target: 'loot' }]),
      loot: {
        id: 'loot',
        title: 'Loot',
        text: ['A potion is added to the backpack.'],
        choices: [],
        automaticEffects: [{ type: 'addItem', target: 'healing-potion' }],
      },
    });
    const initial = engine.startAdventure(data, createTestCharacter());
    const entered = engine.chooseOption(initial, 'continue');

    expect(entered.character.inventory.backpack).toContainEqual({
      itemId: 'healing-potion',
      quantity: 1,
    });
    expect(engine.canGoBack(entered)).toBe(true);

    const previous = engine.goBack(entered);
    expect(previous?.currentNodeId).toBe('start');
    expect(previous?.character.inventory.backpack).toEqual([]);
    expect(engine.canGoBack(previous!)).toBe(false);
  });

  it('completes an adventure once and carries a character into a future adventure', () => {
    const engine = new GameEngine(new DiceService(), new SaveStorageService(new MemoryStorage()));
    const data = adventure({
      start: startNode([{ id: 'finish', label: 'Finish', target: 'ending' }]),
      ending: {
        id: 'ending',
        title: 'Victory',
        text: ['The adventure is complete.'],
        choices: [],
        ending: 'victory',
      },
    });
    const completed = engine.chooseOption(
      engine.startAdventure(data, createTestCharacter()),
      'finish',
    );

    expect(completed.character.status).toBe('completed');
    expect(completed.character.progression.completedAdventures).toEqual([data.id]);
    expect(completed.character.progression.additionalDisciplinesAvailable).toBe(1);

    const prepared = prepareCharacterForNextAdventure(
      completed.character,
      'tracking',
    );
    expect(prepared.status).toBe('alive');
    expect(prepared.disciplines).toContain('tracking');
    expect(prepared.progression.additionalDisciplinesAvailable).toBe(0);
    expect(prepared.progression.completedAdventures).toContain(data.id);
    expect(prepared.inventory.specialItems.map((item) => item.itemId)).toContain(
      'map-of-sommerlund',
    );
  });

  it('resolves a random table check and uses its outcome target', () => {
    const engine = new GameEngine(
      new DiceService({ rng: createOutcomeRng([2], 0, 9) }),
      new SaveStorageService(new MemoryStorage()),
    );
    const data = adventure({
      start: {
        ...startNode([]),
        diceCheck: {
          prompt: 'Choose a number.',
          rollType: 'table',
          outcomes: [
            { min: 0, max: 4, label: 'Safe', target: 'safe' },
            { min: 5, max: 9, label: 'Danger', target: 'danger' },
          ],
        },
      },
      safe: { id: 'safe', title: 'Safe', text: ['Safe.'], choices: [] },
      danger: { id: 'danger', title: 'Danger', text: ['Danger.'], choices: [] },
    });
    const result = engine.resolveNodeDiceCheck(
      engine.startAdventure(data, createTestCharacter()),
    );

    expect(result.roll.value).toBe(2);
    expect(result.state.currentNodeId).toBe('safe');
    expect(result.state.lastResolvedCheck).toMatchObject({
      fromNodeId: 'start',
      outcomeLabel: 'Safe',
      outcomeMin: 0,
      outcomeMax: 4,
      targetNodeId: 'safe',
    });
  });

  it('starts combat and applies an explicit evasion restriction from node effects', () => {
    const engine = new GameEngine(new DiceService(), new SaveStorageService(new MemoryStorage()));
    const data = adventure({
      start: startNode([{ id: 'enter', label: 'Enter', target: 'ambush' }]),
      ambush: {
        id: 'ambush',
        title: 'Ambush',
        text: ['A foe attacks.'],
        choices: [],
        automaticEffects: [
          {
            type: 'startCombat',
            enemy: { id: 'foe', name: 'Foe', combatSkill: 10, endurance: 10 },
            victoryTargetNodeId: 'finish',
            evasionAllowed: true,
            evasionTargetNodeId: 'retreat',
          },
          { type: 'setEvasion', evasionAllowed: false },
        ],
      },
      finish: { id: 'finish', title: 'Finish', text: ['Done.'], choices: [] },
      retreat: { id: 'retreat', title: 'Retreat', text: ['Gone.'], choices: [] },
    });
    const state = engine.chooseOption(
      engine.startAdventure(data, createTestCharacter()),
      'enter',
    );

    expect(state.combat?.enemyId).toBe('foe');
    expect(state.combat?.evasionAllowed).toBe(false);
  });
});
