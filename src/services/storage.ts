import type { Adventure, GameSave } from '@/types/game';

const SAVES_STORAGE_KEY = 'chronicle_gamebook_saves_v2';
const DEAD_CHARS_STORAGE_KEY = 'chronicle_dead_characters_v2';
const CUSTOM_ADVENTURES_KEY = 'chronicle_custom_adventures_v2';

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class MemoryStorage implements StorageLike {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

function getDefaultStorage(): StorageLike {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return new MemoryStorage();
}

function cloneData<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

export class SaveStorageService {
  private readonly storage: StorageLike;
  private readonly now: () => string;

  constructor(storage?: StorageLike, now: () => string = () => new Date().toISOString()) {
    this.storage = storage ?? getDefaultStorage();
    this.now = now;
  }

  listSaves(): GameSave[] {
    const raw = this.storage.getItem(SAVES_STORAGE_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (!Array.isArray(parsed)) return [];
      return (parsed as GameSave[])
        .map((save) => this.syncDeadFlag(save))
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    } catch {
      return [];
    }
  }

  getSave(slotId: string): GameSave | null {
    return this.listSaves().find((s) => s.slotId === slotId) ?? null;
  }

  saveGame(save: GameSave): GameSave {
    const timestamp = this.now();
    const deadSet = this.getDeadCharacterIds();
    const isPermDead =
      save.character.gameMode === 'hard' &&
      (save.character.status === 'dead' || deadSet.has(save.character.id));

    const record: GameSave = cloneData({
      ...save,
      character: {
        ...save.character,
        status: isPermDead ? 'dead' : save.character.status,
      },
      createdAt: save.createdAt || timestamp,
      updatedAt: timestamp,
    });

    if (isPermDead) {
      this.markCharacterPermanentlyDead(
        record.character.id,
        record.character.deathTimestamp ?? timestamp,
      );
    }

    const saves = this.listSaves().filter((s) => s.slotId !== record.slotId);
    saves.unshift(record);
    this.storage.setItem(SAVES_STORAGE_KEY, JSON.stringify(saves));
    return record;
  }

  deleteSave(slotId: string): void {
    const saves = this.listSaves().filter((s) => s.slotId !== slotId);
    this.storage.setItem(SAVES_STORAGE_KEY, JSON.stringify(saves));
  }

  markCharacterPermanentlyDead(characterId: string, deathTimestamp?: string): void {
    const map = this.getDeadCharacterMap();
    const ts = deathTimestamp ?? this.now();
    map[characterId] = ts;
    this.storage.setItem(DEAD_CHARS_STORAGE_KEY, JSON.stringify(map));

    const saves = this.listSaves().map((save) => {
      if (save.character.gameMode === 'hard' && save.character.id === characterId) {
        return {
          ...save,
          character: {
            ...save.character,
            status: 'dead' as const,
            deathTimestamp: save.character.deathTimestamp ?? ts,
          },
        };
      }
      return save;
    });
    this.storage.setItem(SAVES_STORAGE_KEY, JSON.stringify(saves));
  }

  isCharacterPermanentlyDead(characterId: string): boolean {
    return this.getDeadCharacterIds().has(characterId);
  }

  canRestoreSave(save: GameSave): boolean {
    if (save.character.gameMode === 'hard') {
      if (
        save.character.status === 'dead' ||
        this.isCharacterPermanentlyDead(save.character.id)
      ) {
        return false;
      }
    }
    return true;
  }

  getMostRecentRestorableSave(): GameSave | null {
    return this.listSaves().find((save) => this.canRestoreSave(save)) ?? null;
  }

  listCustomAdventures(): Adventure[] {
    const raw = this.storage.getItem(CUSTOM_ADVENTURES_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as Adventure[]) : [];
    } catch {
      return [];
    }
  }

  saveCustomAdventure(adventure: Adventure): void {
    const existing = this.listCustomAdventures().filter((a) => a.id !== adventure.id);
    existing.unshift(cloneData(adventure));
    this.storage.setItem(CUSTOM_ADVENTURES_KEY, JSON.stringify(existing));
  }

  clearAll(): void {
    this.storage.removeItem(SAVES_STORAGE_KEY);
    this.storage.removeItem(DEAD_CHARS_STORAGE_KEY);
    this.storage.removeItem(CUSTOM_ADVENTURES_KEY);
  }

  private getDeadCharacterMap(): Record<string, string> {
    const raw = this.storage.getItem(DEAD_CHARS_STORAGE_KEY);
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, string>;
      }
      return {};
    } catch {
      return {};
    }
  }

  private getDeadCharacterIds(): Set<string> {
    return new Set(Object.keys(this.getDeadCharacterMap()));
  }

  private syncDeadFlag(save: GameSave): GameSave {
    if (
      save.character.gameMode === 'hard' &&
      this.isCharacterPermanentlyDead(save.character.id)
    ) {
      return {
        ...save,
        character: {
          ...save.character,
          status: 'dead',
        },
      };
    }
    return save;
  }
}
