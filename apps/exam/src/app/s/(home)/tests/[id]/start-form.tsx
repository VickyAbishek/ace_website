'use client';

import { useRouter } from 'next/navigation';
import { useId, useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { buttonClass } from '@/components/ui/styles';
import { describeAttemptError } from '@/lib/attempt/errors';
import { rememberNonce } from '@/lib/attempt/session';
import { createClient } from '@/lib/supabase/client';

/** "I have read the instructions" and Start. Starting is a browser call so the nonce stays in this tab. */
export function StartForm({ testId, label }: { testId: string; label: string }) {
  const router = useRouter();
  const [read, setRead] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxId = useId();

  async function start() {
    setBusy(true);
    setError(null);
    const { data, error: rpcError } = await createClient().rpc('student_start_or_resume', {
      p_test_id: testId,
    });
    const started = data as { attempt_id: string; nonce: string } | null;
    if (rpcError || !started) {
      setError(describeAttemptError(rpcError).message);
      setBusy(false);
      return;
    }
    rememberNonce(started.attempt_id, started.nonce);
    router.push(`/s/attempt/${started.attempt_id}`);
  }

  return (
    <div className="flex flex-col gap-3 border-t border-line-2 pt-4">
      <label htmlFor={boxId} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm font-medium">
        <input
          id={boxId}
          type="checkbox"
          className="size-5"
          checked={read}
          onChange={(e) => setRead(e.target.checked)}
        />
        I have read the instructions
      </label>
      {error ? (
        <Alert tone="err" live>
          {error}
        </Alert>
      ) : null}
      <button
        type="button"
        className={`${buttonClass('primary', 'lg')} self-start`}
        disabled={!read || busy}
        aria-busy={busy}
        onClick={start}
      >
        {busy ? 'Starting…' : label}
      </button>
    </div>
  );
}
