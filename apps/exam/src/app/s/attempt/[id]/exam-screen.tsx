'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/styles';
import { EMPTY_ANSWER, blankCount, firstWhere, summarise } from '@/lib/attempt/answers';
import { recallPosition, rememberPosition } from '@/lib/attempt/session';
import { remainingMs } from '@/lib/attempt/timer';
import { createClient } from '@/lib/supabase/client';
import { AnswerSheet } from './answer-sheet';
import { ExamHeader } from './exam-header';
import { type Lang, QuestionPanel } from './question-panel';
import { SubmitDialog } from './submit-dialog';
import { useAttempt } from './use-attempt';
import { useOnline } from './use-online';

const MEDIA_BUCKET = 'question-media';

/** The exam screen (PLAN §8.8; mockup s-exam and s-exam-m). */
export function ExamScreen({ attemptId, defaultLang }: { attemptId: string; defaultLang: Lang }) {
  const a = useAttempt(attemptId);
  const online = useOnline();
  const [current, setCurrent] = useState(0);
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set());
  const [langFor, setLangFor] = useState<Record<string, Lang>>({});
  const [submitOpen, setSubmitOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [media, setMedia] = useState<Record<string, string>>({});
  const enteredAt = useRef(0); // set when the paper is ready and on each move
  const autoSubmitted = useRef(false);
  const lastCopyLog = useRef(0);

  const item = a.items[current];
  const remaining = remainingMs(a.deadline, now, a.offset);

  // Once the paper is in: back to where this tab was (ATT-17), or question 1; start that question's clock.
  if (a.phase === 'ready' && visited.size === 0 && a.items.length > 0) {
    const pos = recallPosition(attemptId);
    const start = pos && pos.current >= 0 && pos.current < a.items.length ? pos.current : 0;
    const ids = new Set(a.items.map((i) => i.id));
    setCurrent(start);
    setVisited(new Set([...(pos?.visited ?? []).filter((v) => ids.has(v)), a.items[start]?.id ?? '']));
  }
  useEffect(() => {
    if (a.phase === 'ready' && enteredAt.current === 0) enteredAt.current = Date.now();
  }, [a.phase]);
  useEffect(() => {
    if (visited.size > 0) rememberPosition(attemptId, current, visited);
  }, [attemptId, current, visited]);

  // ---------------------------------------------------------------- the clock (ATT-14, ATT-20)
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const { submit: submitAttempt } = a;
  const itemOnScreen = a.items[current]?.id;
  // The question on screen has had no move away from it, so its time goes in with the submit.
  const submit = useCallback(
    () =>
      submitAttempt(
        itemOnScreen && enteredAt.current
          ? { itemId: itemOnScreen, timeMs: Date.now() - enteredAt.current }
          : undefined,
      ),
    [itemOnScreen, submitAttempt],
  );
  useEffect(() => {
    if (a.phase !== 'ready' || remaining === null || remaining > 0 || autoSubmitted.current) return;
    autoSubmitted.current = true;
    void submit();
  }, [a.phase, remaining, submit]);

  // ---------------------------------------------------------------- images, signed while the attempt is live
  const mediaNames = useMemo(() => [...new Set(a.items.flatMap((i) => i.media))], [a.items]);
  useEffect(() => {
    if (mediaNames.length === 0) return;
    let live = true;
    void createClient()
      .storage.from(MEDIA_BUCKET)
      .createSignedUrls(mediaNames, 60 * 60)
      .then(({ data }) => {
        if (!live || !data) return;
        setMedia(
          Object.fromEntries(data.flatMap((d) => (d.path && d.signedUrl ? [[d.path, d.signedUrl]] : []))),
        );
      });
    return () => {
      live = false;
    };
  }, [mediaNames]);

  // ---------------------------------------------------------------- moving between questions
  const { recordTime } = a;
  const go = useCallback(
    (index: number) => {
      const target = a.items[index];
      if (!target || index === current) return;
      if (item) recordTime(item.id, Date.now() - enteredAt.current);
      enteredAt.current = Date.now();
      setCurrent(index);
      setVisited((v) => (v.has(target.id) ? v : new Set([...v, target.id])));
      setSheetOpen(false);
    },
    [a.items, current, item, recordTime],
  );

  // ---------------------------------------------------------------- deterrence (ATT-22): logged, not proof
  const { logEvent } = a;
  useEffect(() => {
    const hidden = () => {
      if (document.visibilityState === 'hidden') logEvent('focus_lost');
    };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, [logEvent]);
  const block = (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (Date.now() - lastCopyLog.current > 10_000) {
      lastCopyLog.current = Date.now();
      logEvent('copy_blocked', { kind: e.type });
    }
  };

  // ---------------------------------------------------------------- keyboard (UI-02): 1-6 pick an option
  const { change } = a;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!item || e.altKey || e.ctrlKey || e.metaKey || submitOpen) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const n = Number(e.key);
      if (!Number.isInteger(n) || n < 1 || n > 6) return;
      const opt = item.options[n - 1];
      if (!opt) return;
      const cur = a.answers[item.id] ?? EMPTY_ANSWER;
      const selected =
        item.type === 'multiple'
          ? cur.selected.includes(opt.id)
            ? cur.selected.filter((s) => s !== opt.id)
            : [...cur.selected, opt.id]
          : [opt.id];
      change(item.id, { ...cur, selected, notKnown: false });
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [a.answers, change, item, submitOpen]);

  // ---------------------------------------------------------------- states other than "ready"
  if (a.phase === 'loading') {
    return <Centered>Loading your test…</Centered>;
  }
  if (a.phase === 'error') {
    return (
      <Centered>
        <Alert tone="err">{a.error}</Alert>
        <Link href="/s" className={buttonClass('ink')}>
          Back to my tests
        </Link>
      </Centered>
    );
  }
  if (a.phase === 'replaced') {
    return (
      <Centered>
        <h1 className="font-serif text-2xl font-bold">Opened elsewhere</h1>
        <p className="max-w-md text-center text-ink-2">
          This test is now open on another tab or device, so this one has stopped. Your answers are safe.
        </p>
        <button type="button" className={buttonClass('primary', 'lg')} onClick={() => void a.takeOver()}>
          Continue here
        </button>
      </Centered>
    );
  }
  if (!item || !a.test) return <Centered>This test has no questions.</Centered>;

  const answer = a.answers[item.id] ?? EMPTY_ANSWER;
  const section = a.sections.find((s) => s.id === item.section_id) ?? null;
  const lang = langFor[item.id] ?? defaultLang;
  const summary = summarise(a.items, a.answers, visited);
  const sheet = (
    <AnswerSheet
      items={a.items}
      sections={a.sections}
      answers={a.answers}
      visited={visited}
      current={current}
      onGo={go}
      onFirst={(k) => {
        const i = firstWhere(a.items, a.answers, visited, k);
        if (i >= 0) go(i);
      }}
    />
  );

  return (
    <div
      className="flex min-h-svh flex-col bg-mist select-none"
      onCopy={block}
      onCut={block}
      onContextMenu={block}
    >
      <ExamHeader
        title={a.test.title}
        remaining={remaining}
        saveState={a.saveState}
        waiting={a.waiting}
        online={online}
        onSubmit={() => setSubmitOpen(true)}
      />

      {!a.persistent ? (
        <div className="px-4 pt-3">
          <Alert tone="warn">
            This browser is not keeping answers on the device (private mode?). Stay online and don&apos;t
            close the tab.
          </Alert>
        </div>
      ) : null}

      {a.sections.length > 1 ? (
        <nav
          aria-label="Sections"
          className="flex gap-1 overflow-x-auto border-b border-line bg-surface px-3"
        >
          {a.sections.map((s) => {
            const first = a.items.findIndex((i) => i.section_id === s.id);
            const count = a.items.filter((i) => i.section_id === s.id).length;
            return (
              <button
                key={s.id}
                type="button"
                aria-current={s.id === item.section_id ? 'true' : undefined}
                onClick={() => go(first)}
                className="-mb-px min-h-11 border-b-2 border-transparent px-3 text-sm font-semibold whitespace-nowrap text-ink-3 aria-[current=true]:border-brand-700 aria-[current=true]:text-ink"
              >
                {s.title} <span className="font-normal tabular-nums">· {count}</span>
              </button>
            );
          })}
        </nav>
      ) : null}

      <div className="mx-auto grid w-full max-w-6xl flex-1 gap-4 p-3 pb-28 md:grid-cols-[minmax(0,1fr)_300px] md:p-5 md:pb-5">
        <main id="main" className="flex flex-col gap-4 rounded-md border border-line bg-surface p-4 md:p-6">
          <QuestionPanel
            key={item.id}
            item={item}
            number={current + 1}
            sectionTitle={a.sections.length > 1 ? (section?.title ?? null) : null}
            answer={answer}
            lang={lang}
            onLang={(l) => setLangFor((m) => ({ ...m, [item.id]: l }))}
            notKnownOption={a.test.answer_not_known_option}
            blankPenalty={a.test.blank_penalty}
            rejection={a.rejections[item.id]}
            media={media}
            onChange={(next) => change(item.id, next)}
          />
          <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-line-2 pt-4">
            <button
              type="button"
              className={buttonClass('ghost')}
              onClick={() => change(item.id, { ...EMPTY_ANSWER, marked: answer.marked })}
            >
              Clear answer
            </button>
            <button
              type="button"
              aria-pressed={answer.marked}
              className={`${buttonClass('default')} aria-pressed:border-flag aria-pressed:text-flag`}
              onClick={() => change(item.id, { ...answer, marked: !answer.marked })}
            >
              {answer.marked ? 'Marked for review' : 'Mark for review'}
            </button>
            <span className="flex-1" />
            <button
              type="button"
              className={buttonClass('default')}
              onClick={() => go(current - 1)}
              disabled={current === 0}
            >
              Previous
            </button>
            <button
              type="button"
              className={buttonClass('ink')}
              onClick={() => (current < a.items.length - 1 ? go(current + 1) : setSubmitOpen(true))}
            >
              {current < a.items.length - 1 ? 'Save and next' : 'Save and finish'}
            </button>
          </div>
        </main>

        <aside
          aria-label="Answer sheet"
          className="hidden self-start rounded-md border border-line bg-surface p-4 md:block"
        >
          <h2 className="mb-3 text-sm font-bold">Answer sheet</h2>
          {sheet}
        </aside>
      </div>

      {/* Phones: a bar with the counts that opens the sheet from the bottom. */}
      <div className="fixed inset-x-0 bottom-0 flex items-center gap-3 border-t border-line bg-surface px-3 py-2 md:hidden">
        <span className="text-sm tabular-nums">
          <strong>{summary.answered + summary.answered_marked}</strong> answered ·{' '}
          <strong>{summary.marked + summary.answered_marked}</strong> marked ·{' '}
          {summary.not_answered + summary.not_visited + summary.marked} left
        </span>
        <span className="flex-1" />
        <button type="button" className={buttonClass('default')} onClick={() => setSheetOpen(true)}>
          Answer sheet
        </button>
      </div>
      <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)}>
        {sheet}
      </BottomSheet>

      <SubmitDialog
        open={submitOpen}
        onClose={() => setSubmitOpen(false)}
        summary={summary}
        blanks={blankCount(a.items, a.answers)}
        blankPenalty={a.test.blank_penalty}
        waiting={a.waiting}
        online={online}
        remaining={remaining}
        onSubmit={submit}
      />
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <main
      id="main"
      className="flex min-h-svh flex-col items-center justify-center gap-4 bg-mist p-6 text-ink-2"
    >
      {children}
    </main>
  );
}

function BottomSheet({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label="Answer sheet"
      onClose={onClose}
      className="mx-0 mt-auto mb-0 max-h-[80svh] w-full max-w-none rounded-t-lg border-t border-line bg-surface p-0 text-ink backdrop:bg-ink/40"
    >
      {open ? (
        <div className="flex flex-col gap-3 p-4">
          <div className="flex items-center">
            <h2 className="text-sm font-bold">Answer sheet</h2>
            <span className="flex-1" />
            <button type="button" className={buttonClass('ghost')} onClick={onClose}>
              Close
            </button>
          </div>
          {children}
        </div>
      ) : null}
    </dialog>
  );
}
