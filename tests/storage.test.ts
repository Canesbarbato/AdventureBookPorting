import { describe, expect, it } from 'vitest';
import { createBook1Character } from '@/engine/characterCreation';
import { SaveStorageService, type StorageLike } from '@/services/storage';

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

describe('SaveStorageService', () => {
  it('persists multiple save slots and sorts newest first', () => {
    let tick = 0;
    const timestamps = ['2026-01-01T10:00:00.000Z', '2026-01-01T10:05:00.000Z'];
    const storage = new SaveStorageService(
      new MemoryStorage(),
      () => timestamps[Math.min(tick++, timestamps.length - 1)],
    );
    const character = createBook1Character({
      id: 'storage-hero',
      name: 'Talia',
      gameMode: 'standard',
      disciplines: ['camouflage', 'hunting', 'sixth-sense', 'healing', 'mindblast'],
      combatSkillBase: 15,
      enduranceMax: 23,
      startingGold: 3,
      bonusEquipmentRoll: 6,
    });

    const baseSave = {
      slotId: 'slot-1',
      slotName: 'First Save',
      adventureId: 'book-one',
      adventureTitle: 'Flight from the Dark',
      currentNodeId: 'section-1',
      character,
      flags: {},
      combat: null,
      lastRoll: null,
      history: ['section-1'],
      createdAt: '',
      updatedAt: '',
    };
    storage.saveGame(baseSave);
    storage.saveGame({ ...baseSave, slotId: 'slot-2', slotName: 'Second Save' });

    expect(storage.listSaves().map((save) => save.slotId)).toEqual(['slot-2', 'slot-1']);
    storage.deleteSave('slot-1');
    expect(storage.listSaves()).toHaveLength(1);
  });
});
