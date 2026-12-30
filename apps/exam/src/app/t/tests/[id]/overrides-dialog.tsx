'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Dialog } from '@/components/ui/dialog';
import { buttonClass, inputClass, labelClass } from '@/components/ui/styles';
import { formatDateTime } from '@/lib/format';
import { isoToIstLocal, istLocalToIso } from '@/lib/tests/time';
import { clearOverride, loadAssignees, setOverride, type Assignee } from '../actions';

/** Per-student exceptions (TST-10): extra minutes, extra attempts, a custom window, always with a reason. */
export function OverridesDialog({ testId }: { testId: string }) {
  return (
    <Dialog
      trigger="Give a student extra time"
      triggerVariant="default"
      triggerSize="md"
      title="Student exceptions"
    >
      {(close) => <OverridesBody testId={testId} close={close} />}
    </Dialog>
  );
}

function OverridesBody({ testId, close }: { testId: string; close: () => void }) {
  const router = useRouter();
  const [rows, setRows] = useState<Assignee[] | null>(null);
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState<Assignee | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  /** The row whose exception is being cleared, so only its button spins. */
  const [clearing, setClearing] = useState<string | null>(null);

  const load = () =>
    start(async () => {
      const res = await loadAssignees(testId);
      if (res.ok) setRows(res.rows);
      else setError(res.message);
    });
  // Load once when the dialog opens.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, []);

  if (editing) {
    return (
      <OverrideForm
        testId={testId}
        person={editing}
        onDone={(changed) => {
          setEditing(null);
          if (changed) {
            load();
            router.refresh();
          }
        }}
      />
    );
  }

  const shown = (rows ?? []).filter((r) =>
    `${r.full_name} ${r.roll_no ?? ''}`.toLowerCase().includes(filter.toLowerCase()),
  );
  return (
    <>
      <label>
        <span className={labelClass}>Find a student</span>
        <input className={inputClass} value={filter} onChange={(e) => setFilter(e.target.value)} />
      </label>
      {error ? (
        <Alert tone="err" live>
          <span>{error}</span>
        </Alert>
      ) : null}
      {rows === null ? (
        <p className="text-sm text-ink-3" role="status">
          Loading…
        </p>
      ) : null}
      {rows && rows.length === 0 ? <p className="text-sm text-ink-2">Nobody is assigned yet.</p> : null}
      <ul className="flex max-h-[340px] flex-col divide-y divide-line-2 overflow-y-auto">
        {shown.map((r) => (
          <li key={r.id} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1">
              <span className="font-semibold">{r.full_name}</span>
              <span className="text-ink-3"> · {r.via.join(', ')}</span>
              {r.override ? (
                <span className="block text-xs text-ink-2">
                  {[
                    r.override.extra_minutes ? `+${r.override.extra_minutes} min` : null,
                    r.override.extra_attempts
                      ? `+${r.override.extra_attempts} attempt${r.override.extra_attempts === 1 ? '' : 's'}`
                      : null,
                    r.override.closes_at ? `closes ${formatDateTime(r.override.closes_at)}` : null,
                  ]
                    .filter(Boolean)
                    .join(', ')}{' '}
                  ({r.override.reason})
                </span>
              ) : null}
            </span>
            <button
              type="button"
              className={buttonClass('default', 'sm')}
              disabled={pending}
              onClick={() => setEditing(r)}
            >
              {r.override ? 'Change' : 'Add'}
            </button>
            {r.override ? (
              <button
                type="button"
                className={buttonClass('ghost', 'sm')}
                disabled={pending}
                aria-busy={pending && clearing === r.id}
                onClick={() => {
                  setClearing(r.id);
                  start(async () => {
                    const res = await clearOverride(testId, r.id);
                    if (!res.ok) setError(res.message);
                    else {
                      load();
                      router.refresh();
                    }
                  });
                }}
              >
                Clear
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      <div className="flex justify-end">
        <button type="button" className={buttonClass('ghost')} onClick={close}>
          Done
        </button>
      </div>
    </>
  );
}

function OverrideForm({
  testId,
  person,
  onDone,
}: {
  testId: string;
  person: Assignee;
  onDone: (changed: boolean) => void;
}) {
  const o = person.override;
  const [minutes, setMinutes] = useState(String(o?.extra_minutes ?? 0));
  const [attempts, setAttempts] = useState(String(o?.extra_attempts ?? 0));
  const [opens, setOpens] = useState(isoToIstLocal(o?.opens_at));
  const [closes, setCloses] = useState(isoToIstLocal(o?.closes_at));
  const [reason, setReason] = useState(o?.reason ?? '');
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function save() {
    setError(null);
    if ((opens && !istLocalToIso(opens)) || (closes && !istLocalToIso(closes))) {
      setError('Enter valid dates and times, or leave them blank.');
      return;
    }
    start(async () => {
      const res = await setOverride(testId, person.id, {
        extra_minutes: Number(minutes),
        extra_attempts: Number(attempts),
        opens_at: opens ? istLocalToIso(opens) : null,
        closes_at: closes ? istLocalToIso(closes) : null,
        reason,
      });
      if (!res.ok) setError(res.message);
      else onDone(true);
    });
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <p className="text-sm font-semibold">{person.full_name}</p>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={labelClass}>Extra minutes</span>
          <input
            className={`${inputClass} tabular-nums`}
            inputMode="numeric"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
          />
        </label>
        <label>
          <span className={labelClass}>Extra attempts</span>
          <input
            className={`${inputClass} tabular-nums`}
            inputMode="numeric"
            value={attempts}
            onChange={(e) => setAttempts(e.target.value)}
          />
        </label>
        <label>
          <span className={labelClass}>Own opening (IST), optional</span>
          <input
            type="datetime-local"
            className={inputClass}
            value={opens}
            onChange={(e) => setOpens(e.target.value)}
          />
        </label>
        <label>
          <span className={labelClass}>Own closing (IST), optional</span>
          <input
            type="datetime-local"
            className={inputClass}
            value={closes}
            onChange={(e) => setCloses(e.target.value)}
          />
        </label>
      </div>
      <label>
        <span className={labelClass}>Reason (kept in the audit log)</span>
        <input
          className={inputClass}
          value={reason}
          maxLength={300}
          required
          onChange={(e) => setReason(e.target.value)}
        />
      </label>
      {error ? (
        <Alert tone="err" live>
          <span>{error}</span>
        </Alert>
      ) : null}
      <div className="flex justify-end gap-2">
        <button type="button" className={buttonClass('ghost')} onClick={() => onDone(false)}>
          Back
        </button>
        <button className={buttonClass('primary')} disabled={pending} aria-busy={pending}>
          {pending ? 'Saving…' : 'Save exception'}
        </button>
      </div>
    </form>
  );
}
