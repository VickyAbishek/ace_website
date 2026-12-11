'use client';

import { memoryStore, type QueueEntry, type QueueStore } from './queue';

const DB_NAME = 'ace-exam';
const STORE = 'answers';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function openDb(): Promise<IDBDatabase> {
  const req = indexedDB.open(DB_NAME, 1);
  req.onupgradeneeded = () => {
    const store = req.result.createObjectStore(STORE, { keyPath: 'key' });
    store.createIndex('attemptId', 'attemptId');
  };
  return request(req);
}

/**
 * The answer queue on IndexedDB, so unsent answers survive a reload, a crash or a dead battery (ATT-15).
 * Falls back to memory when IndexedDB is missing (some private-browsing modes): answers then still save
 * while online, but a reload with unsent answers loses them, and the before-unload warning says so.
 */
export async function indexedDbStore(): Promise<{ store: QueueStore; persistent: boolean }> {
  if (typeof indexedDB === 'undefined') return { store: memoryStore(), persistent: false };
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return { store: memoryStore(), persistent: false };
  }
  const tx = (mode: IDBTransactionMode) => db.transaction(STORE, mode).objectStore(STORE);
  const done = (t: IDBTransaction) =>
    new Promise<void>((resolve, reject) => {
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });

  const store: QueueStore = {
    all: (attemptId) => request(tx('readonly').index('attemptId').getAll(attemptId)) as Promise<QueueEntry[]>,
    put: async (entry) => {
      const os = tx('readwrite');
      os.put(entry);
      await done(os.transaction);
    },
    remove: async (keys) => {
      const os = tx('readwrite');
      for (const k of keys) os.delete(k);
      await done(os.transaction);
    },
  };
  return { store, persistent: true };
}
