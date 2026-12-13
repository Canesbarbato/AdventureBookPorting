import { createPinia, setActivePinia } from 'pinia';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/stores/gameStore';
import type { Adventure, StoryNode } from '@/types/game';
import { createTestCharacter } from './helpers';

function adventure(nodes: Record<string, StoryNode>): Adventure {
  return {
    id: 'store-navigation-test',
    title: 'Store Navigation Test',
    version: '1.0.0',
    summary: 'Synthetic store navigation test.',
    startingNode: 'start',
    nodes,
  };
}

describe('Game store navigation', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('exposes and applies the engine Back action', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('[]', { status: 200 })),
    );
    setActivePinia(createPinia());
    const store = useGameStore();
    await store.initAdventures();

    store.adventures = [
      adventure({
        start: {
          id: 'start',
          title: 'Start',
          text: ['Beginning.'],
          choices: [{ id: 'continue', label: 'Continue', target: 'next' }],
        },
        next: {
          id: 'next',
          title: 'Next',
          text: ['Next step.'],
          choices: [],
        },
      }),
    ];
    store.startNewAdventure('store-navigation-test', createTestCharacter());
    store.chooseOption('continue');

    expect(store.state?.currentNodeId).toBe('next');
    store.rollManualTable();
    expect(store.state?.lastRoll).not.toBeNull();
    expect(store.canGoBack).toBe(true);
    expect(store.goBack()).toBe(true);
    expect(store.state?.currentNodeId).toBe('next');
    expect(store.state?.lastRoll).toBeNull();
    expect(store.goBack()).toBe(true);
    expect(store.state?.currentNodeId).toBe('start');
    expect(store.canGoBack).toBe(false);
  });
});
