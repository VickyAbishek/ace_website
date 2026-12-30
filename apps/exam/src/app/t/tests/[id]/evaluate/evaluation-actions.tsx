'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useBusyAction } from '@/lib/ui/use-busy-action';
import { Alert } from '@/components/ui/alert';
import { Dialog } from '@/components/ui/dialog';
import { buttonClass } from '@/components/ui/styles';
import { formatDateTime } from '@/lib/format';
import type { Evaluation, ResultPhase } from '@/lib/results/queries';
import { type ActionResult, setReleased, setSolutionsVisible, startEvaluation } from './actions';

interface Props {
  testId: string;
  canEdit: boolean;
  mode: 'teacher' | 'instant';
  phase: ResultPhase;
  blocker: Evaluation['blocker'];
  evaluatedAt: string | null;
  evaluatedBy: string | null;
  runs: number;
  needsReevaluation: boolean;
  releasedAt: string | null;
  solutionsVisible: boolean;
  latestClose: string | null;
  flagged: number;
}

/** What the teacher can do next, with the reason when they can't (PLAN §8.6). */
export function EvaluationActions(p: Props) {
  const router = useRouter();
  const { pending, run, isBusy } = useBusyAction<'evaluate' | 'release' | 'unrelease' | 'solutions'>();
  const [message, setMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const act = (key: 'evaluate' | 'release' | 'unrelease' | 'solutions', fn: () => Promise<ActionResult>, done: string, after?: () => void) =>
    run(key, async () => {
      const res = await fn();
      if (res.ok) {
        setMessage({ tone: 'ok', text: done });
        after?.();
        router.refresh();
      } else setMessage({ tone: 'err', text: res.message });
    });

  const evaluated = p.evaluatedAt !== null;
  const blocked = p.blocker !== null;
  const reason = p.blocker
    ? p.blocker.writing > 0
      ? `${p.blocker.writing === 1 ? '1 student is' : `${p.blocker.writing} students are`} still writing. Evaluation opens when they finish${p.blocker.until ? `, by ${formatDateTime(p.blocker.until)}` : ''}.`
      : `Opens for evaluation after ${formatDateTime(p.blocker.until)}, when the last student's time is up.`
    : null;

  return (
    <div className="flex flex-col gap-3">
      {message ? (
        <Alert tone={message.tone} live>
          {message.text}
        </Alert>
      ) : null}

      {p.needsReevaluation ? (
        <Alert tone="warn">
          A key, a question or an attempt changed after the last evaluation. Run it again before
          {p.releasedAt ? ' students see the new scores.' : ' releasing.'}
        </Alert>
      ) : null}

      {evaluated ? (
        <p className="text-sm text-ink-2">
          Evaluated {formatDateTime(p.evaluatedAt)}
          {p.evaluatedBy ? ` by ${p.evaluatedBy}` : ''}
          {p.runs > 1 ? ` (run ${p.runs})` : ''}.
          {p.flagged > 0
            ? ` ${p.flagged === 1 ? '1 question needs' : `${p.flagged} questions need`} a key check below.`
            : ''}
        </p>
      ) : p.mode === 'instant' ? (
        <p className="text-sm text-ink-2">
          Each attempt is marked when it is submitted and the student sees the score straight away. After
          fixing a key, run the evaluation again.
        </p>
      ) : null}
      {p.releasedAt ? (
        <p className="text-sm text-ink-2">
          Results released {formatDateTime(p.releasedAt)}. Students now see their scores
          {p.solutionsVisible ? ', and the answers once everyone has finished' : ''}.
        </p>
      ) : null}

      {p.canEdit ? (
        <div className="flex flex-wrap items-center gap-2">
          {reason ? <p className="w-full text-sm text-ink-2">{reason}</p> : null}
          <ConfirmButton
            label={evaluated || p.mode === 'instant' ? 'Re-evaluate' : 'Start evaluation'}
            variant={!evaluated || p.needsReevaluation ? 'primary' : 'default'}
            disabled={blocked || pending}
            busy={isBusy('evaluate')}
            title={evaluated ? 'Evaluate again?' : 'Start evaluation?'}
            body={
              evaluated
                ? 'Every submitted attempt is marked again with the current keys. Changed scores are recorded in the audit log.'
                : 'Every submitted attempt is marked now. Students see nothing until you release results.'
            }
            onConfirm={() =>
              act(
                'evaluate',
                () => startEvaluation(p.testId),
                'Evaluated. Check the flagged questions, then release results.',
              )
            }
          />
          {p.mode === 'teacher' && evaluated && !p.releasedAt ? (
            <ConfirmButton
              label="Release results to students"
              variant="ink"
              disabled={pending || p.needsReevaluation}
              busy={isBusy('release')}
              title="Release results?"
              body={
                p.solutionsVisible
                  ? 'Students see their scores, ranks and, once everyone has finished, the answers and explanations.'
                  : 'Students see their scores and ranks. Answers stay hidden (solutions are off).'
              }
              onConfirm={() => act('release', () => setReleased(p.testId, true), 'Results released.')}
            />
          ) : null}
          {p.releasedAt ? (
            <ConfirmButton
              label="Unrelease"
              variant="ghost"
              disabled={pending}
              busy={isBusy('unrelease')}
              title="Hide results again?"
              body="Students go back to seeing “Awaiting results” until you release again."
              onConfirm={() => act('unrelease', () => setReleased(p.testId, false), 'Results hidden from students.')}
            />
          ) : null}
          <label className="ml-auto flex min-h-10 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-5"
              checked={p.solutionsVisible}
              disabled={pending}
              onChange={(e) =>
                act(
                  'solutions',
                  () => setSolutionsVisible(p.testId, e.target.checked),
                  e.target.checked ? 'Students will see the answers.' : 'Answers hidden from students.',
                )
              }
            />
            Show answers and explanations to students
          </label>
        </div>
      ) : (
        <p className="text-sm text-ink-3">
          Only the test&apos;s owner or an admin can evaluate and release it.
        </p>
      )}
    </div>
  );
}

function ConfirmButton(p: {
  label: string;
  variant: Parameters<typeof buttonClass>[0];
  disabled: boolean;
  /** This button's own action is running: show the spinner. */
  busy?: boolean;
  title: string;
  body: string;
  onConfirm: () => void;
}) {
  if (p.disabled) {
    return (
      <button type="button" className={buttonClass(p.variant)} disabled aria-busy={p.busy || undefined}>
        {p.label}
      </button>
    );
  }
  return (
    <Dialog trigger={p.label} triggerVariant={p.variant} triggerSize="md" title={p.title}>
      {(close) => (
        <>
          <p className="text-sm text-ink-2">{p.body}</p>
          <div className="flex justify-end gap-2">
            <button type="button" className={buttonClass()} onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              className={buttonClass(p.variant === 'ghost' ? 'default' : p.variant)}
              onClick={() => {
                close();
                p.onConfirm();
              }}
            >
              {p.label}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}
