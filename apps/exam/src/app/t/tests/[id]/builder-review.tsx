'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Dialog } from '@/components/ui/dialog';
import { buttonClass, panelClass } from '@/components/ui/styles';
import { formatDateTime } from '@/lib/format';
import { describeProblem, type BuilderStep } from '@/lib/tests/errors';
import type { TestDetail } from '@/lib/tests/queries';
import { deleteTest, publishTest } from '../actions';
import { LockNote } from './lock-note';
import { TestSummary } from './test-summary';

interface Props {
  detail: TestDetail;
  dirty: boolean;
  pending: boolean;
  onGo: (step: BuilderStep) => void;
  onSave: () => Promise<boolean>;
}

/** Step 5: what students will get, the publish checklist from the database (TST-01), then publish. */
export function ReviewStep({ detail, dirty, pending, onGo, onSave }: Props) {
  const router = useRouter();
  const t = detail.test;
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  function publish(close: () => void) {
    setError(null);
    start(async () => {
      if (dirty && !(await onSave())) return;
      const res = await publishTest(t.id);
      if (!res.ok) {
        setError(res.message);
        close();
        router.refresh();
        return;
      }
      close();
      router.refresh();
    });
  }

  function remove() {
    start(async () => {
      const res = await deleteTest(t.id);
      if (!res.ok) setError(res.message);
      else router.push('/t/tests');
    });
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <TestSummary detail={detail} />

      <section className={`${panelClass} flex flex-col gap-3 p-5`} aria-labelledby="check-h">
        <h2 id="check-h" className="font-serif text-lg font-bold">
          Ready to publish?
        </h2>
        {dirty ? (
          <Alert tone="warn">
            <span>You have unsaved changes. They will be saved before publishing.</span>
          </Alert>
        ) : null}
        {detail.checklist.length === 0 ? (
          <Alert tone="ok">
            <span>Everything is in place.</span>
          </Alert>
        ) : (
          <ul className="flex flex-col gap-2" aria-label="Before you can publish">
            {detail.checklist.map((p) => {
              const d = describeProblem(p);
              return (
                <li
                  key={p.code}
                  className="flex items-start gap-2 rounded-[8px] bg-warn-50 px-3 py-2 text-sm text-[#5E2F03]"
                >
                  <span className="flex-1">{d.text}</span>
                  <button
                    type="button"
                    className={buttonClass('default', 'sm')}
                    onClick={() => onGo(d.step)}
                    disabled={pending}
                  >
                    Fix
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {error ? (
          <Alert tone="err" live>
            <span>{error}</span>
          </Alert>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Link href={`/t/tests/${t.id}/preview`} className={buttonClass()}>
            Preview as student
          </Link>
          <span className="flex-1" />
          <Dialog trigger="Publish" triggerVariant="primary" triggerSize="md" title="Publish this test?">
            {(close) => (
              <>
                <p className="text-sm text-ink-2">
                  Assigned students will see it on their dashboard and can start at{' '}
                  {formatDateTime(t.opens_at)} IST.
                </p>
                <LockNote />
                <div className="flex justify-end gap-2">
                  <button type="button" className={buttonClass('ghost')} onClick={close}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className={buttonClass('primary')}
                    disabled={busy}
                    aria-busy={busy}
                    onClick={() => publish(close)}
                  >
                    {busy ? 'Publishing…' : 'Publish test'}
                  </button>
                </div>
              </>
            )}
          </Dialog>
        </div>
        <div className="border-t border-line-2 pt-3">
          <Dialog trigger="Delete draft" triggerVariant="ghost" title="Delete this draft?">
            {(close) => (
              <>
                <p className="text-sm text-ink-2">
                  The draft and its sections go. The questions stay in the bank.
                </p>
                <div className="flex justify-end gap-2">
                  <button type="button" className={buttonClass('ghost')} onClick={close}>
                    Keep it
                  </button>
                  <button type="button" className={buttonClass('danger')} disabled={busy} aria-busy={busy} onClick={remove}>
                    {busy ? 'Deleting…' : 'Delete draft'}
                  </button>
                </div>
              </>
            )}
          </Dialog>
        </div>
      </section>
    </div>
  );
}
