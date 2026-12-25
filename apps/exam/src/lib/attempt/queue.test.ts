import { describe, expect, it } from 'vitest';
import { AnswerQueue, memoryStore } from './queue';
import type { SavePayload } from './answers';

const p = (item: string, sel: string): SavePayload => ({
  item_id: item,
  selected: [sel],
  numeric: null,
  not_known: false,
  marked: false,
  time_ms: 0,
});

/** ATT-15: the offline queue. */
describe('AnswerQueue', () => {
  const t = (item: string, sel: string, ms: number): SavePayload => ({ ...p(item, sel), time_ms: ms });

  it('adds up time from a replaced, unsent change (SECURITY-REVIEW A5)', async () => {
    const q = await AnswerQueue.open('att-1', memoryStore());
    await q.put(t('a', '1', 10_000));
    await q.put(t('a', '2', 0));
    expect(q.pending()[0]?.payload).toMatchObject({ selected: ['2'], time_ms: 10_000 });
  });

  it('never counts time twice when a sent change is replaced before its ack', async () => {
    const q = await AnswerQueue.open('att-1', memoryStore());
    await q.put(t('a', '1', 10_000));
    const sent = q.pending();
    await q.put(t('a', '2', 3_000)); // the 10 s are in flight; the new entry carries 13 s
    await q.ack(sent); // the server stored 10 s, so 3 s remain to send
    expect(q.pending().map((e) => e.payload)).toMatchObject([{ selected: ['2'], time_ms: 3_000 }]);
  });

  it('keeps the remaining time across a reload after an ack', async () => {
    const store = memoryStore();
    const q = await AnswerQueue.open('att-1', store);
    await q.put(t('a', '1', 10_000));
    const sent = q.pending();
    await q.put(t('a', '2', 3_000));
    await q.ack(sent);
    const again = await AnswerQueue.open('att-1', store);
    expect(again.pending()[0]?.payload.time_ms).toBe(3_000);
  });

  it('keeps only the latest value per item, in the order items were last changed', async () => {
    const q = await AnswerQueue.open('att-1', memoryStore());
    await q.put(p('a', '1'));
    await q.put(p('b', '1'));
    await q.put(p('a', '2'));
    const pending = q.pending();
    expect(pending.map((e) => [e.payload.item_id, e.payload.selected])).toEqual([
      ['b', ['1']],
      ['a', ['2']],
    ]);
    expect(q.size).toBe(2);
  });

  it('survives a reload: a new queue over the same store sees the same answers', async () => {
    const store = memoryStore();
    const q1 = await AnswerQueue.open('att-1', store);
    await q1.put(p('a', '1'));
    await q1.put(p('b', '2'));
    const q2 = await AnswerQueue.open('att-1', store);
    expect(q2.pending().map((e) => e.payload.item_id)).toEqual(['a', 'b']);
  });

  it('keeps attempts apart', async () => {
    const store = memoryStore();
    await (await AnswerQueue.open('att-1', store)).put(p('a', '1'));
    expect((await AnswerQueue.open('att-2', store)).size).toBe(0);
  });

  it('drops an entry once acknowledged, unless it changed while the save was in flight', async () => {
    const q = await AnswerQueue.open('att-1', memoryStore());
    await q.put(p('a', '1'));
    await q.put(p('b', '1'));
    const batch = q.pending();
    await q.put(p('a', '2')); // changed during the request
    await q.ack(batch);
    expect(q.pending().map((e) => [e.payload.item_id, e.payload.selected])).toEqual([['a', ['2']]]);
  });

  it('takes batches of at most 50', async () => {
    const q = await AnswerQueue.open('att-1', memoryStore());
    for (let i = 0; i < 60; i++) await q.put(p(`i${i}`, '1'));
    expect(q.pending(50)).toHaveLength(50);
    expect(q.pending(50)[0]?.payload.item_id).toBe('i0');
  });

  it('can drop entries the server refused for good', async () => {
    const q = await AnswerQueue.open('att-1', memoryStore());
    await q.put(p('a', '1'));
    await q.drop(['a']);
    expect(q.size).toBe(0);
  });
});
