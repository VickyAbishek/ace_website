'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useBusyAction } from '@/lib/ui/use-busy-action';
import { Alert } from '@/components/ui/alert';
import {
  buttonClass,
  chipClass,
  inputClass,
  labelClass,
  panelClass,
  tableClass,
  textareaClass,
} from '@/components/ui/styles';
import { TYPE_LABEL } from '@/lib/questions/payload';
import { formatMarks } from '@/lib/tests/draft';
import type { TestDetail } from '@/lib/tests/queries';
import { isoToIstLocal, istLocalToIso } from '@/lib/tests/time';
import { duplicateTest, setTestArchived, updatePublished } from '../actions';
import { PHASE_CHIP } from '../phase';
import { StudentPicker, type PersonPick } from './builder-assign';
import { LockNote } from './lock-note';
import { OverridesDialog } from './overrides-dialog';
import { TestSummary } from './test-summary';

interface Props {
  detail: TestDetail;
  batches: { id: string; name: string }[];
}

/** A published (or archived, or read-only) test: the paper, the lock banner and the few changes still allowed (TST-03). */
export function PublishedTest({ detail, batches }: Props) {
  const router = useRouter();
  const t = detail.test;
  const chip = PHASE_CHIP[t.phase];
  const editable = t.can_edit && t.status === 'published';
  const [message, setMessage] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const { pending, run: runAction, isBusy } = useBusyAction<'duplicate' | 'archive' | 'save' | 'add'>();

  const run = (key: 'archive' | 'save' | 'add', fn: () => Promise<{ ok: boolean; message?: string }>, ok: string) => {
    setMessage(null);
    runAction(key, async () => {
      const res = await fn();
      if (!res.ok) setMessage({ tone: 'err', text: res.message ?? '' });
      else {
        setMessage({ tone: 'ok', text: ok });
        router.refresh();
      }
    });
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">{t.title}</h1>
        <span className={chipClass(chip.tone)}>{chip.label}</span>
        {t.category_name ? <span className={chipClass('info')}>{t.category_name}</span> : null}
        <span className="flex-1" />
        {t.status === 'published' ? (
          <Link href={`/t/tests/${t.id}/evaluate`} className={buttonClass('ink')}>
            Evaluation and results
          </Link>
        ) : null}
        <Link href={`/t/tests/${t.id}/preview`} className={buttonClass()}>
          Preview as student
        </Link>
        <button
          type="button"
          className={buttonClass()}
          disabled={pending}
          aria-busy={isBusy('duplicate')}
          onClick={() =>
            runAction('duplicate', async () => {
              const res = await duplicateTest(t.id);
              if (res.ok) router.push(`/t/tests/${res.testId}?step=details`);
              else setMessage({ tone: 'err', text: res.message });
            })
          }
        >
          Duplicate
        </button>
        {t.can_edit && t.status !== 'draft' ? (
          <button
            type="button"
            className={buttonClass('ghost')}
            disabled={pending}
            aria-busy={isBusy('archive')}
            onClick={() =>
              run(
                'archive',
                () => setTestArchived(t.id, t.status !== 'archived'),
                t.status === 'archived' ? 'Restored.' : 'Archived.',
              )
            }
          >
            {t.status === 'archived' ? 'Restore' : 'Archive'}
          </button>
        ) : null}
      </div>

      {t.status === 'published' ? <LockNote published /> : null}
      {!t.can_edit ? (
        <Alert tone="info">
          <span>{t.owner_name ?? 'Another teacher'} owns this test. You can view it and duplicate it.</span>
        </Alert>
      ) : null}
      {message ? (
        <Alert tone={message.tone} live>
          <span>{message.text}</span>
        </Alert>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <TestSummary detail={detail} />
          <Paper detail={detail} />
        </div>
        {editable ? (
          <div className="flex flex-col gap-4">
            <ChangesPanel
              detail={detail}
              pending={pending}
              busy={isBusy('save')}
              onSave={(patch) => run('save', () => updatePublished(t.id, patch), 'Saved.')}
            />
            <AddPeoplePanel
              detail={detail}
              batches={batches}
              pending={pending}
              busy={isBusy('add')}
              onAdd={(b, p) =>
                run('add', () => updatePublished(t.id, { add_batch_ids: b, add_person_ids: p }), 'Added.')
              }
            />
            <section className={`${panelClass} flex flex-col gap-2 p-5`} aria-labelledby="exceptions-h">
              <h2 id="exceptions-h" className="font-serif text-lg font-bold">
                Student exceptions
              </h2>
              <p className="text-sm text-ink-3">
                Extra time, an extra attempt or a different window for one student (power cut, illness).
              </p>
              <OverridesDialog testId={t.id} />
            </section>
          </div>
        ) : null}
      </div>
    </>
  );
}

function Paper({ detail }: { detail: TestDetail }) {
  return (
    <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="paper-h">
      <h2 id="paper-h" className="p-5 pb-2 font-serif text-lg font-bold">
        Questions
      </h2>
      <table className={tableClass}>
        {detail.sections.map((s) => (
          <tbody key={s.id}>
            <tr>
              <th scope="rowgroup" colSpan={3} className="text-sm! text-ink!">
                {s.title} <span className="font-normal text-ink-3">· {s.items.length}</span>
              </th>
            </tr>
            {s.items.map((i, n) => (
              <tr key={i.id}>
                <td className="w-10 text-ink-3 tabular-nums">{n + 1}</td>
                <td>
                  <div className="text-xs text-ink-3">
                    <span className="font-semibold">Q-{i.question.number}</span> ·{' '}
                    {TYPE_LABEL[i.question.type]}
                    {i.question.current_version_no > i.question.version_no
                      ? ' · edited in the bank since (this test keeps its version)'
                      : ''}
                  </div>
                  <div className="line-clamp-2 text-sm">{i.question.stem}</div>
                </td>
                <td className="w-28 text-right whitespace-nowrap tabular-nums">
                  {formatMarks(
                    i.marks ?? detail.test.default_marks,
                    i.negative_marks ?? detail.test.default_negative,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </section>
  );
}

function ChangesPanel({
  detail,
  pending,
  busy,
  onSave,
}: {
  detail: TestDetail;
  pending: boolean;
  busy: boolean;
  onSave: (patch: Record<string, unknown>) => void;
}) {
  const t = detail.test;
  const [title, setTitle] = useState(t.title);
  const [instructions, setInstructions] = useState(t.instructions ?? '');
  const [closes, setCloses] = useState(isoToIstLocal(t.closes_at));
  const [releases, setReleases] = useState(isoToIstLocal(t.results_release_at));
  const [evaluation, setEvaluation] = useState(t.evaluation_mode);
  const [solutions, setSolutions] = useState(t.solutions_visible);
  const [error, setError] = useState<string | null>(null);

  function save() {
    setError(null);
    const patch: Record<string, unknown> = {};
    if (title.trim() !== t.title) patch.title = title;
    if (instructions.trim() !== (t.instructions ?? '')) patch.instructions = instructions;
    if (closes !== isoToIstLocal(t.closes_at)) {
      const iso = istLocalToIso(closes);
      if (!iso) return setError('Enter a valid closing date and time.');
      patch.closes_at = iso;
    }
    if (releases !== isoToIstLocal(t.results_release_at)) {
      const iso = releases ? istLocalToIso(releases) : '';
      if (iso === null) return setError('Enter a valid date and time for results.');
      patch.results_release_at = iso;
    }
    if (evaluation !== t.evaluation_mode) patch.evaluation_mode = evaluation;
    if (solutions !== t.solutions_visible) patch.solutions_visible = solutions;
    if (Object.keys(patch).length === 0) return setError('Nothing has changed.');
    onSave(patch);
  }

  return (
    <section className={`${panelClass} flex flex-col gap-3 p-5`} aria-labelledby="changes-h">
      <h2 id="changes-h" className="font-serif text-lg font-bold">
        Change
      </h2>
      <label>
        <span className={labelClass}>Title</span>
        <input
          className={inputClass}
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
        />
      </label>
      <label>
        <span className={labelClass}>Instructions for students</span>
        <textarea
          className={textareaClass}
          rows={4}
          value={instructions}
          maxLength={10000}
          onChange={(e) => setInstructions(e.target.value)}
        />
      </label>
      <label>
        <span className={labelClass}>Closes (IST){t.phase === 'open' ? ': can only move later' : ''}</span>
        <input
          type="datetime-local"
          className={`${inputClass} tabular-nums`}
          value={closes}
          onChange={(e) => setCloses(e.target.value)}
        />
      </label>
      {t.mode === 'exam' && evaluation === 'teacher' ? (
        <label>
          <span className={labelClass}>Results publish at (IST), blank = hold until you publish by hand</span>
          <input
            type="datetime-local"
            className={`${inputClass} tabular-nums`}
            value={releases}
            onChange={(e) => setReleases(e.target.value)}
          />
        </label>
      ) : null}
      {t.mode === 'exam' ? (
        <fieldset className="flex flex-col gap-1 text-sm">
          <legend className={labelClass}>Papers are marked</legend>
          <label className="flex min-h-9 items-center gap-2">
            <input
              type="radio"
              name="pe"
              checked={evaluation === 'teacher'}
              onChange={() => setEvaluation('teacher')}
            />
            Automatically, at the results time
          </label>
          <label className="flex min-h-9 items-center gap-2">
            <input
              type="radio"
              name="pe"
              checked={evaluation === 'instant'}
              onChange={() => setEvaluation('instant')}
            />
            As each student submits
          </label>
        </fieldset>
      ) : null}
      <label className="flex min-h-9 items-center gap-2 text-sm">
        <input type="checkbox" checked={solutions} onChange={(e) => setSolutions(e.target.checked)} />
        Show answers and explanations with results
      </label>
      {error ? (
        <Alert tone="err" live>
          <span>{error}</span>
        </Alert>
      ) : null}
      <button
        type="button"
        className={buttonClass('primary', 'md', 'self-end')}
        disabled={pending}
        aria-busy={busy}
        onClick={save}
      >
        {busy ? 'Saving…' : 'Save changes'}
      </button>
    </section>
  );
}

function AddPeoplePanel({
  detail,
  batches,
  pending,
  busy,
  onAdd,
}: {
  detail: TestDetail;
  batches: { id: string; name: string }[];
  pending: boolean;
  busy: boolean;
  onAdd: (batchIds: string[], personIds: string[]) => void;
}) {
  const assignedBatches = new Set(detail.assignments.batches.map((b) => b.id));
  const assignedPeople = new Set(detail.assignments.people.map((p) => p.id));
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [people, setPeople] = useState<PersonPick[]>([]);
  const fresh = people.filter((p) => !assignedPeople.has(p.id));
  const available = batches.filter((b) => !assignedBatches.has(b.id));

  return (
    <section className={`${panelClass} flex flex-col gap-3 p-5`} aria-labelledby="add-h">
      <h2 id="add-h" className="font-serif text-lg font-bold">
        Add students
      </h2>
      <p className="text-sm text-ink-3">Assignments can be added after publishing, not removed.</p>
      {available.length ? (
        <fieldset className="flex flex-col">
          <legend className={labelClass}>Batches</legend>
          {available.map((b) => (
            <label key={b.id} className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={batchIds.includes(b.id)}
                onChange={(e) =>
                  setBatchIds(e.target.checked ? [...batchIds, b.id] : batchIds.filter((x) => x !== b.id))
                }
              />
              {b.name}
            </label>
          ))}
        </fieldset>
      ) : null}
      <StudentPicker bare title="Students" people={people} onChange={setPeople} />
      <button
        type="button"
        className={buttonClass('primary', 'md', 'self-end')}
        disabled={pending || (batchIds.length === 0 && fresh.length === 0)}
        aria-busy={busy}
        onClick={() => {
          onAdd(
            batchIds,
            fresh.map((p) => p.id),
          );
          setBatchIds([]);
          setPeople([]);
        }}
      >
        {busy ? 'Adding…' : 'Add to test'}
      </button>
    </section>
  );
}
