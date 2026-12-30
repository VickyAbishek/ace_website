'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Dialog } from '@/components/ui/dialog';
import { buttonClass, inputClass, labelClass } from '@/components/ui/styles';
import { reopenAttempt } from './actions';

/** Give one student more time after their attempt closed (network failure, illness). Answers are kept. */
export function ReopenDialog({
  testId,
  attemptId,
  name,
}: {
  testId: string;
  attemptId: string;
  name: string;
}) {
  return (
    <Dialog trigger="Reopen" triggerVariant="ghost" title={`Reopen ${name}'s attempt`}>
      {(close) => <ReopenForm testId={testId} attemptId={attemptId} close={close} />}
    </Dialog>
  );
}

function ReopenForm({ testId, attemptId, close }: { testId: string; attemptId: string; close: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [minutes, setMinutes] = useState('15');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await reopenAttempt(testId, attemptId, minutes, reason);
          if (res.ok) {
            close();
            router.refresh();
          } else setError(res.message);
        });
      }}
    >
      <p className="text-sm text-ink-2">
        They can continue from where they stopped, with their answers kept. If the test was already evaluated,
        run the evaluation again once they finish.
      </p>
      <label>
        <span className={labelClass}>Minutes from now</span>
        <input
          className={inputClass}
          inputMode="numeric"
          value={minutes}
          onChange={(e) => setMinutes(e.target.value)}
        />
      </label>
      <label>
        <span className={labelClass}>Reason (kept in the audit log)</span>
        <input
          className={inputClass}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
        />
      </label>
      {error ? (
        <Alert tone="err" live>
          {error}
        </Alert>
      ) : null}
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass()} onClick={close}>
          Cancel
        </button>
        <button type="submit" className={buttonClass('primary')} disabled={pending} aria-busy={pending}>
          {pending ? 'Reopening…' : 'Reopen'}
        </button>
      </div>
    </form>
  );
}
