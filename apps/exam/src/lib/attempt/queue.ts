/**
 * The offline answer queue (PLAN §8.8, TEST-PLAN ATT-15). Every change is written here first, so an answer
 * made with no network survives a reload or a crash; a background flush sends batches to the server and
 * removes what it acknowledged. One entry per item: the latest value wins.
 */
import type { SavePayload } from './answers';

export interface QueueEntry {
  key: string; // `${attemptId}:${itemId}`
  attemptId: string;
  seq: number; // increases on every change, so an ack never removes a newer value
  payload: SavePayload;
}

/** Where entries persist. IndexedDB in the browser (see queue-idb.ts), memory in tests. */
export interface QueueStore {
  all(attemptId: string): Promise<QueueEntry[]>;
  put(entry: QueueEntry): Promise<void>;
  remove(keys: string[]): Promise<void>;
}

export const MAX_BATCH = 50;

export class AnswerQueue {
  private entries = new Map<string, QueueEntry>();
  private seq = 0;

  private constructor(
    readonly attemptId: string,
    private readonly store: QueueStore,
  ) {}

  static async open(attemptId: string, store: QueueStore): Promise<AnswerQueue> {
    const q = new AnswerQueue(attemptId, store);
    const saved = await store.all(attemptId);
    for (const e of saved.sort((x, y) => x.seq - y.seq)) {
      q.entries.set(e.payload.item_id, e);
      q.seq = Math.max(q.seq, e.seq);
    }
    return q;
  }

  get size(): number {
    return this.entries.size;
  }

  async put(payload: SavePayload): Promise<void> {
    this.seq += 1;
    // The server adds time_ms to its total, so time from a change this one replaces must not be lost.
    const carried = this.entries.get(payload.item_id)?.payload.time_ms ?? 0;
    const entry: QueueEntry = {
      key: `${this.attemptId}:${payload.item_id}`,
      attemptId: this.attemptId,
      seq: this.seq,
      payload: { ...payload, time_ms: carried + payload.time_ms },
    };
    this.entries.delete(payload.item_id); // re-insert so the map keeps "last changed" order
    this.entries.set(payload.item_id, entry);
    await this.store.put(entry);
  }

  /** Oldest changes first, at most `limit`. */
  pending(limit = Infinity): QueueEntry[] {
    return [...this.entries.values()].slice(0, limit);
  }

  /** The server stored these: forget them, unless the item changed again since this batch was taken. */
  async ack(sent: readonly QueueEntry[]): Promise<void> {
    const done = sent.filter((e) => this.entries.get(e.payload.item_id)?.seq === e.seq);
    for (const e of done) this.entries.delete(e.payload.item_id);
    if (done.length) await this.store.remove(done.map((e) => e.key));
    // A newer change carried the sent time forward; the server has it now, so keep only the rest.
    for (const e of sent) {
      const current = this.entries.get(e.payload.item_id);
      if (!current || current.seq === e.seq) continue;
      const rest = Math.max(0, current.payload.time_ms - e.payload.time_ms);
      const updated: QueueEntry = { ...current, payload: { ...current.payload, time_ms: rest } };
      this.entries.set(e.payload.item_id, updated);
      await this.store.put(updated);
    }
  }

  /** The server refused these for good (a format problem, or the time is up): stop retrying them. */
  async drop(itemIds: readonly string[]): Promise<void> {
    const keys = itemIds.filter((id) => this.entries.delete(id)).map((id) => `${this.attemptId}:${id}`);
    if (keys.length) await this.store.remove(keys);
  }
}

/** A store that lives only as long as the object: for tests, and the fallback when IndexedDB is unavailable. */
export function memoryStore(): QueueStore {
  const rows = new Map<string, QueueEntry>();
  return {
    all: async (attemptId) =>
      [...rows.values()].filter((e) => e.attemptId === attemptId).map((e) => ({ ...e })),
    put: async (entry) => {
      rows.set(entry.key, { ...entry });
    },
    remove: async (keys) => {
      for (const k of keys) rows.delete(k);
    },
  };
}
