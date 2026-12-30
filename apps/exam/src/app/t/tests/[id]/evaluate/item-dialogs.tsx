'use client';

import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Dialog } from '@/components/ui/dialog';
import { buttonClass, inputClass, labelClass } from '@/components/ui/styles';
import type { EvaluationItem } from '@/lib/results/queries';
import { type ActionResult, correctKey, setItemStatus } from './actions';

const LETTERS = 'ABCDEF';

/** Per-question fixes after a test is published: correct the key, or drop it / make it a bonus (EVL-09, EVL-10). */
export function ItemActions({ testId, item }: { testId: string; item: EvaluationItem }) {
  return (
    <span className="inline-flex gap-1.5">
      <Dialog trigger="Fix key" title={`Question ${item.number}: correct answer`}>
        {(close) => <KeyForm testId={testId} item={item} close={close} />}
      </Dialog>
      <Dialog
        trigger={item.status === 'active' ? 'Drop or bonus' : 'Change'}
        title={`Question ${item.number}: counting`}
      >
        {(close) => <StatusForm testId={testId} item={item} close={close} />}
      </Dialog>
    </span>
  );
}

function useSubmit(close: () => void) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const submit = (fn: () => Promise<ActionResult>) =>
    start(async () => {
      const res = await fn();
      if (res.ok) {
        close();
        router.refresh();
      } else setError(res.message);
    });
  return { pending, error, submit };
}

function KeyForm({ testId, item, close }: { testId: string; item: EvaluationItem; close: () => void }) {
  const { pending, error, submit } = useSubmit(close);
  const [ids, setIds] = useState<string[]>(item.key?.correct_option_ids ?? []);
  const [min, setMin] = useState(item.key?.numeric_min?.toString() ?? '');
  const [max, setMax] = useState(item.key?.numeric_max?.toString() ?? '');
  const [reason, setReason] = useState('');
  const multiple = item.type === 'multiple';
  const toggle = (id: string) =>
    setIds((cur) => (multiple ? (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]) : [id]));

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        const key =
          item.type === 'numeric' ? { numeric_min: min, numeric_max: max } : { correct_option_ids: ids };
        submit(() => correctKey(testId, item.id, key, reason));
      }}
    >
      <p className="line-clamp-3 text-sm text-ink-2">{item.stem}</p>
      {item.type === 'numeric' ? (
        <div className="grid grid-cols-2 gap-3">
          <label>
            <span className={labelClass}>Lowest accepted</span>
            <input
              className={inputClass}
              inputMode="decimal"
              value={min}
              onChange={(e) => setMin(e.target.value)}
            />
          </label>
          <label>
            <span className={labelClass}>Highest accepted</span>
            <input
              className={inputClass}
              inputMode="decimal"
              value={max}
              onChange={(e) => setMax(e.target.value)}
            />
          </label>
        </div>
      ) : (
        <fieldset className="flex flex-col gap-1.5">
          <legend className={labelClass}>{multiple ? 'Every correct option' : 'The correct option'}</legend>
          {item.options.map((o, i) => (
            <label
              key={o.id}
              className="flex min-h-10 items-center gap-3 rounded-md border border-line px-3 text-sm"
            >
              <input
                type={multiple ? 'checkbox' : 'radio'}
                name="key"
                className="size-5"
                checked={ids.includes(o.id)}
                onChange={() => toggle(o.id)}
              />
              <span className="font-semibold">{LETTERS[i]}</span> {o.text}
            </label>
          ))}
        </fieldset>
      )}
      <label>
        <span className={labelClass}>Reason (kept in the audit log)</span>
        <input
          className={inputClass}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={300}
        />
      </label>
      <p className="text-xs text-ink-3">
        Only this test changes; the question in the bank keeps its key. Run the evaluation again afterwards.
      </p>
      {error ? (
        <Alert tone="err" live>
          {error}
        </Alert>
      ) : null}
      <div className="flex flex-wrap justify-end gap-2">
        {item.key?.overridden ? (
          <button
            type="button"
            className={`${buttonClass('ghost')} mr-auto`}
            disabled={pending}
            onClick={() =>
              submit(() => correctKey(testId, item.id, null, reason || 'Back to the question’s key'))
            }
          >
            Use the question&apos;s key
          </button>
        ) : null}
        <button type="button" className={buttonClass()} onClick={close}>
          Cancel
        </button>
        <button type="submit" className={buttonClass('primary')} disabled={pending} aria-busy={pending}>
          {pending ? 'Saving…' : 'Save key'}
        </button>
      </div>
    </form>
  );
}

const STATUS_CHOICES = [
  { value: 'active', label: 'Counts as usual' },
  { value: 'dropped', label: 'Drop: counts for nobody, and the total goes down' },
  { value: 'bonus', label: 'Bonus: everyone gets full marks, blanks included' },
] as const;

function StatusForm({ testId, item, close }: { testId: string; item: EvaluationItem; close: () => void }) {
  const { pending, error, submit } = useSubmit(close);
  const [status, setStatus] = useState<EvaluationItem['status']>(item.status);
  const [reason, setReason] = useState('');
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit(() => setItemStatus(testId, item.id, status, reason));
      }}
    >
      <fieldset className="flex flex-col gap-1.5">
        <legend className={labelClass}>How this question counts</legend>
        {STATUS_CHOICES.map((c) => (
          <label
            key={c.value}
            className="flex min-h-10 items-center gap-3 rounded-md border border-line px-3 text-sm"
          >
            <input
              type="radio"
              name="status"
              className="size-5"
              checked={status === c.value}
              onChange={() => setStatus(c.value)}
            />
            {c.label}
          </label>
        ))}
      </fieldset>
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
        <button type="submit" className={buttonClass('primary')} disabled={pending || status === item.status} aria-busy={pending}>
          {pending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  );
}
