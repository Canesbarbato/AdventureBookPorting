import type { Adventure } from '@/types/game';
import type { ImportedAsset } from './semanticParser';

const DATABASE_NAME = 'chronicle-local-imports';
const DATABASE_VERSION = 1;
const ADVENTURE_STORE = 'adventures';
const ASSET_STORE = 'assets';

interface StoredAsset {
  key: string;
  adventureId: string;
  path: string;
  mimeType: string;
  bytes: Uint8Array;
}

let databasePromise: Promise<IDBDatabase> | undefined;

export async function saveLocalImport(
  adventure: Adventure,
  assets: ImportedAsset[],
): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(
    [ADVENTURE_STORE, ASSET_STORE],
    'readwrite',
  );
  const adventureStore = transaction.objectStore(ADVENTURE_STORE);
  const assetStore = transaction.objectStore(ASSET_STORE);
  const completed = transactionDone(transaction);
  const existingAssets = assetStore
    .index('adventureId')
    .openCursor(IDBKeyRange.only(adventure.id));
  existingAssets.onsuccess = () => {
    const cursor = existingAssets.result;
    if (cursor) {
      cursor.delete();
      cursor.continue();
      return;
    }
    adventureStore.put(adventure);
    for (const asset of assets) {
      const record: StoredAsset = {
        key: assetKey(adventure.id, asset.path),
        adventureId: adventure.id,
        path: asset.path,
        mimeType: asset.mimeType,
        bytes: new Uint8Array(asset.data),
      };
      assetStore.put(record);
    }
  };
  await completed;
}

export async function listLocalImports(): Promise<Adventure[]> {
  const database = await openDatabase();
  const transaction = database.transaction(ADVENTURE_STORE, 'readonly');
  const completed = transactionDone(transaction);
  const request = transaction.objectStore(ADVENTURE_STORE).getAll();
  const [adventures] = await Promise.all([
    requestResult<Adventure[]>(request),
    completed,
  ]);
  return adventures;
}

export async function getLocalImportAsset(
  adventureId: string,
  path: string,
): Promise<Blob | undefined> {
  const database = await openDatabase();
  const transaction = database.transaction(ASSET_STORE, 'readonly');
  const completed = transactionDone(transaction);
  const request = transaction
    .objectStore(ASSET_STORE)
    .get(assetKey(adventureId, path));
  const [result] = await Promise.all([
    requestResult<StoredAsset | undefined>(request),
    completed,
  ]);
  if (!result) return undefined;
  const buffer = new ArrayBuffer(result.bytes.byteLength);
  new Uint8Array(buffer).set(result.bytes);
  return new Blob([buffer], { type: result.mimeType });
}

function openDatabase(): Promise<IDBDatabase> {
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(
      new Error('This browser does not support local IndexedDB storage.'),
    );
  }
  databasePromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(ADVENTURE_STORE)) {
        database.createObjectStore(ADVENTURE_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(ASSET_STORE)) {
        const assets = database.createObjectStore(ASSET_STORE, { keyPath: 'key' });
        assets.createIndex('adventureId', 'adventureId', { unique: false });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      databasePromise = undefined;
      reject(request.error ?? new Error('Could not open local import storage.'));
    };
    request.onblocked = () => {
      databasePromise = undefined;
      reject(new Error('Local import storage is blocked by another browser tab.'));
    };
  });
  return databasePromise;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('A local import storage request failed.'));
  });
}

function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('Local import storage failed.'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Local import storage was aborted.'));
  });
}

function assetKey(adventureId: string, path: string): string {
  return `${adventureId}:${path}`;
}
