import { summarizeAdventure, validateAdventure } from '@/services/adventureLoader';
import type { SaveStorageService } from '@/services/storage';
import type { Adventure, AdventureSummary } from '@/types/game';
import { DEMO_ADVENTURE } from '@/data/demoAdventure';

export function loadStoredCustomAdventures(storage?: SaveStorageService): Adventure[] {
  const map = new Map<string, Adventure>();

  if (storage) {
    for (const custom of storage.listCustomAdventures()) {
      const check = validateAdventure(custom);
      if (check.valid) {
        map.set(custom.id, custom);
      }
    }
  }

  return Array.from(map.values());
}

/**
 * In local Vite dev mode, loads normalized adventures through dev-only middleware.
 * Never runs in production static builds.
 */
export async function fetchDevSourceAdventures(): Promise<Adventure[]> {
  const adventures: Adventure[] = [DEMO_ADVENTURE];
  if (!import.meta.env.DEV || typeof fetch === 'undefined') return adventures;
  const res = await fetch('/__dev-adventures.json');
  if (!res.ok) {
    throw new Error(
      `Local semantic adventure endpoint returned ${res.status} ${res.statusText}.`,
    );
  }
  const payload = (await res.json()) as unknown;
  if (!Array.isArray(payload)) {
    throw new Error('Local semantic adventure endpoint must return a JSON array.');
  }
  for (const [index, item] of payload.entries()) {
    const validation = validateAdventure(item);
    if (!validation.valid) {
      throw new Error(
        `Local semantic adventure at index ${index} is invalid: ${validation.errors.join(' ')}`,
      );
    }
    adventures.push(item as Adventure);
  }
  return adventures;
}

export function listAdventureSummaries(adventures: Adventure[]): AdventureSummary[] {
  return adventures.map(summarizeAdventure);
}
