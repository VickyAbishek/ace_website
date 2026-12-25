'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  type Answer,
  type PaperItem,
  type PaperSection,
  EMPTY_ANSWER,
  fromSaved,
  toSavePayload,
} from '@/lib/attempt/answers';
import { ANSWER_REJECTIONS, describeAttemptError } from '@/lib/attempt/errors';
import { AnswerQueue, MAX_BATCH } from '@/lib/attempt/queue';
import { indexedDbStore } from '@/lib/attempt/queue-idb';
import { forgetNonce, recallNonce, rememberNonce } from '@/lib/attempt/session';
import { offsetFrom } from '@/lib/attempt/timer';
import { codeOf } from '@/lib/errors';
import type { Json } from '@/lib/database.types';
import { createClient } from '@/lib/supabase/client';

/**
 * The exam screen's engine (PLAN §8.8, §6.7-6.8; TEST-PLAN ATT-15..23). Answers go to an IndexedDB queue
 * first and reach the server in batches: 1.5 s after a change, every 5 s, when the network returns and
 * before submitting. The server clock and the session nonce decide everything; this hook only follows.
 */

export const DEBOUNCE_MS = 1500;
export const FLUSH_EVERY_MS = 5000;
/** How long Submit waits for a background save that is already running. */
export const SUBMIT_WAIT_MS = 10_000;

export type Phase = 'loading' | 'ready' | 'replaced' | 'error';
export type SaveState = 'saved' | 'saving' | 'offline' | 'failed';
type EventKind = 'focus_lost' | 'fullscreen_exit' | 'copy_blocked' | 'offline' | 'online' | 'resume';

export interface PaperTest {
  id: string;
  title: string;
  mode: 'exam' | 'practice';
  answer_not_known_option: boolean;
  blank_penalty: number;
}

interface PaperResponse {
  test?: PaperTest;
  attempt: { id: string; status: string; deadline_at?: string | null };
  sections?: PaperSection[];
  items?: PaperItem[];
  saved?: {
    item_id: string;
    selected: string[] | null;
    numeric: string | null;
    not_known: boolean;
    marked: boolean;
  }[];
  server_now: string;
}

interface SaveResponse {
  accepted: string[];
  rejected: { item_id: string; reason: string }[];
  attempt_status: string;
  server_now: string;
}

const isOnline = () => typeof navigator === 'undefined' || navigator.onLine;

export function useAttempt(attemptId: string) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const nonce = useRef<string | null>(null);
  const queue = useRef<AnswerQueue | null>(null);
  const inFlight = useRef(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const events = useRef<{ kind: EventKind; meta?: Record<string, unknown> }[]>([]);
  const closing = useRef(false);

  const [phase, setPhase] = useState<Phase>('loading');
  const [error, setError] = useState<string | null>(null);
  const [test, setTest] = useState<PaperTest | null>(null);
  const [sections, setSections] = useState<PaperSection[]>([]);
  const [items, setItems] = useState<PaperItem[]>([]);
  const [deadline, setDeadline] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [rejections, setRejections] = useState<Record<string, string>>({});
  const [waiting, setWaiting] = useState(0);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const [persistent, setPersistent] = useState(true);

  const syncClock = useCallback((serverNow: string | undefined) => {
    if (serverNow) setOffset(offsetFrom(serverNow, Date.now()));
  }, []);

  /** The attempt is over (submitted elsewhere, or time ran out): show what was received. */
  const finish = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    forgetNonce(attemptId);
    router.replace(`/s/results/${attemptId}`);
  }, [attemptId, router]);

  const refreshWaiting = useCallback(() => {
    const n = queue.current?.size ?? 0;
    setWaiting(n);
    setSaveState((s) =>
      n === 0
        ? s === 'failed'
          ? 'failed'
          : 'saved'
        : !isOnline()
          ? 'offline'
          : s === 'saved'
            ? 'saving'
            : s,
    );
  }, []);

  // ---------------------------------------------------------------- sending
  const sendEvents = useCallback(async () => {
    if (!nonce.current || events.current.length === 0 || !isOnline()) return;
    const batch = events.current.splice(0, 50);
    const { error: e } = await supabase.rpc('student_log_events', {
      p_attempt_id: attemptId,
      p_nonce: nonce.current,
      p_events: batch as unknown as Json,
    });
    if (e && !codeOf(e)) events.current.unshift(...batch); // network: try again later; coded refusals are dropped
  }, [attemptId, supabase]);

  const flush = useCallback(async (): Promise<boolean> => {
    const q = queue.current;
    if (!q || !nonce.current || inFlight.current || closing.current) return (q?.size ?? 0) === 0;
    if (!isOnline()) {
      refreshWaiting();
      return false;
    }
    inFlight.current = true;
    try {
      while (q.size > 0) {
        setSaveState('saving');
        const batch = q.pending(MAX_BATCH);
        const { data, error: e } = await supabase.rpc('student_save_answers', {
          p_attempt_id: attemptId,
          p_nonce: nonce.current,
          p_answers: batch.map((b) => b.payload) as unknown as Json,
        });
        if (e) {
          const code = codeOf(e);
          if (code === 'SESSION_REPLACED') setPhase('replaced');
          else if (code === 'NOT_FOUND' || code === 'NOT_ACTIVE') {
            setError(describeAttemptError(e).message);
            setPhase('error');
          } else setSaveState(isOnline() && code ? 'failed' : 'offline');
          return false;
        }
        const res = data as unknown as SaveResponse;
        syncClock(res.server_now);
        await q.ack(batch.filter((b) => res.accepted.includes(b.payload.item_id)));
        if (res.rejected.length) {
          await q.drop(res.rejected.map((r) => r.item_id));
          setRejections((prev) => ({
            ...prev,
            ...Object.fromEntries(
              res.rejected.map((r) => [
                r.item_id,
                ANSWER_REJECTIONS[r.reason] ?? 'That answer could not be saved.',
              ]),
            ),
          }));
        }
        if (res.attempt_status !== 'in_progress') {
          finish();
          return false;
        }
      }
      setSaveState('saved');
      void sendEvents();
      return true;
    } finally {
      inFlight.current = false;
      refreshWaiting();
    }
  }, [attemptId, finish, refreshWaiting, sendEvents, supabase, syncClock]);

  // ---------------------------------------------------------------- loading and taking over
  const load = useCallback(
    async (takeOver: boolean) => {
      setPhase('loading');
      let n = takeOver ? null : recallNonce(attemptId);
      if (!n) {
        const { data, error: e } = await supabase.rpc('student_resume_attempt', { p_attempt_id: attemptId });
        const r = data as { status: string; nonce?: string } | null;
        if (e || !r) {
          setError(describeAttemptError(e).message);
          setPhase('error');
          return;
        }
        if (r.status !== 'in_progress' || !r.nonce) {
          finish();
          return;
        }
        n = r.nonce;
        rememberNonce(attemptId, n);
      }
      nonce.current = n;

      const { data, error: e } = await supabase.rpc('student_get_paper', {
        p_attempt_id: attemptId,
        p_nonce: n,
      });
      if (e) {
        if (codeOf(e) === 'SESSION_REPLACED') {
          setPhase('replaced');
          return;
        }
        setError(describeAttemptError(e).message);
        setPhase('error');
        return;
      }
      const paper = data as unknown as PaperResponse;
      syncClock(paper.server_now);
      if (paper.attempt.status !== 'in_progress' || !paper.items || !paper.test) {
        finish();
        return;
      }

      if (!queue.current) {
        const { store, persistent: p } = await indexedDbStore();
        queue.current = await AnswerQueue.open(attemptId, store);
        setPersistent(p);
      }
      // What the server holds, overlaid with anything this device changed but has not sent yet.
      const merged = fromSaved(paper.saved ?? []);
      for (const e2 of queue.current.pending()) {
        const p2 = e2.payload;
        merged[p2.item_id] = {
          selected: p2.selected ?? [],
          numeric: p2.numeric,
          notKnown: p2.not_known,
          marked: p2.marked,
        };
      }
      setTest(paper.test);
      setSections(paper.sections ?? []);
      setItems(paper.items);
      setDeadline(paper.attempt.deadline_at ?? null);
      setAnswers(merged);
      setPhase('ready');
      refreshWaiting();
      if (takeOver) events.current.push({ kind: 'resume' });
      void flush();
    },
    [attemptId, finish, flush, refreshWaiting, supabase, syncClock],
  );

  useEffect(() => {
    // Loading talks to the server and to IndexedDB, then sets state: the effect starts it once per attempt.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(false);
  }, [load]);

  // ---------------------------------------------------------------- changing answers
  const change = useCallback(
    (itemId: string, next: Answer, timeMs = 0) => {
      setAnswers((prev) => ({ ...prev, [itemId]: next }));
      setRejections((prev) =>
        itemId in prev ? Object.fromEntries(Object.entries(prev).filter(([k]) => k !== itemId)) : prev,
      );
      const q = queue.current;
      if (!q) return;
      void q.put(toSavePayload(itemId, next, timeMs)).then(() => {
        refreshWaiting();
        if (debounce.current) clearTimeout(debounce.current);
        debounce.current = setTimeout(() => void flush(), DEBOUNCE_MS);
      });
    },
    [flush, refreshWaiting],
  );

  /** Time spent on an item, reported when the student moves away from it (for the teacher's reports). */
  const recordTime = useCallback(
    (itemId: string, timeMs: number) => {
      if (timeMs < 1000) return;
      change(itemId, answers[itemId] ?? EMPTY_ANSWER, timeMs);
    },
    [answers, change],
  );

  const logEvent = useCallback((kind: EventKind, meta?: Record<string, unknown>) => {
    events.current.push(meta ? { kind, meta } : { kind });
  }, []);

  // ---------------------------------------------------------------- background flushing and the network
  useEffect(() => {
    if (phase !== 'ready') return;
    const every = setInterval(() => {
      if ((queue.current?.size ?? 0) > 0 || events.current.length > 0) void flush();
    }, FLUSH_EVERY_MS);
    const online = () => {
      logEvent('online', { waiting: queue.current?.size ?? 0 });
      void flush();
    };
    const offline = () => {
      logEvent('offline');
      refreshWaiting();
    };
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    return () => {
      clearInterval(every);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
    };
  }, [flush, logEvent, phase, refreshWaiting]);

  // Warn before leaving with unsent answers (ATT-23).
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if ((queue.current?.size ?? 0) > 0 && !closing.current) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, []);

  // ---------------------------------------------------------------- submitting
  /**
   * Submit. `last` is the time spent on the question on screen, which no move away from it has recorded.
   * A background flush already running is awaited, so its answers are not reported as missing.
   */
  const submit = useCallback(async (last?: { itemId: string; timeMs: number }): Promise<string | null> => {
    const q = queue.current;
    if (q && last && last.timeMs >= 1000) {
      await q.put(toSavePayload(last.itemId, answers[last.itemId] ?? EMPTY_ANSWER, last.timeMs));
    }
    for (let waited = 0; inFlight.current && waited < SUBMIT_WAIT_MS; waited += 100) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    const synced = await flush();
    if (!synced && (queue.current?.size ?? 0) > 0) {
      return isOnline()
        ? 'Some answers have not reached us yet. Wait a moment and try again.'
        : "You're offline. Submit when the connection is back; your answers are safe on this device.";
    }
    if (closing.current) return null;
    const { data, error: e } = await supabase.rpc('student_submit', {
      p_attempt_id: attemptId,
      p_nonce: nonce.current ?? '',
    });
    if (e) {
      if (codeOf(e) === 'SESSION_REPLACED') setPhase('replaced');
      return describeAttemptError(e).message;
    }
    syncClock((data as { server_now?: string } | null)?.server_now);
    finish();
    return null;
  }, [answers, attemptId, finish, flush, supabase, syncClock]);

  return {
    phase,
    error,
    test,
    sections,
    items,
    deadline,
    offset,
    answers,
    rejections,
    waiting,
    saveState,
    persistent,
    change,
    recordTime,
    logEvent,
    flush,
    submit,
    takeOver: () => load(true),
  };
}
