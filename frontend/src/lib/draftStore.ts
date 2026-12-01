/**
 * Saves unfinished forms in this browser (IndexedDB) so nothing is lost if the user
 * leaves the page. IndexedDB is used instead of localStorage because it can store File
 * objects (the chosen photos). Every call fails quietly: if storage is unavailable
 * (private mode, quota, old browser) the form still works, it just isn't remembered.
 */

const DB_NAME = 'rentsource';
const STORE = 'drafts';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function loadDraft<T>(key: string): Promise<T | null> {
  try {
    return ((await run('readonly', (s) => s.get(key))) as T | undefined) ?? null;
  } catch {
    return null;
  }
}

/** Returns false if the draft couldn't be saved (e.g. storage full). */
export async function saveDraft<T>(key: string, value: T): Promise<boolean> {
  try {
    await run('readwrite', (s) => s.put(value, key));
    return true;
  } catch {
    return false;
  }
}

export async function deleteDraft(key: string): Promise<void> {
  try {
    await run('readwrite', (s) => s.delete(key));
  } catch {
    /* nothing to clean up */
  }
}

/** Removes every saved draft, e.g. on sign out so the next person on this device can't see them. */
export async function clearAllDrafts(): Promise<void> {
  try {
    await run('readwrite', (s) => s.clear());
  } catch {
    /* nothing to clean up */
  }
}
