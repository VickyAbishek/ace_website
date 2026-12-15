import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { buttonClass, chipClass, panelClass, tableClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { formatScore } from '@/lib/results/format';
import { type Evaluation, type LiveRow, loadEvaluation, loadLiveStatus } from '@/lib/results/queries';
import { EvaluationActions } from './evaluation-actions';
import { ItemActions } from './item-dialogs';
import { ReopenDialog } from './reopen-dialog';

export const metadata: Metadata = { title: 'Evaluation' };

const STEPS = ['Closed', 'Evaluated', 'Released'] as const;

const STATE: Record<LiveRow['state'], { label: string; tone: Parameters<typeof chipClass>[0] }> = {
  not_started: { label: 'Not started', tone: 'neutral' },
  in_progress: { label: 'Writing', tone: 'info' },
  submitted: { label: 'Submitted', tone: 'ok' },
  auto_submitted: { label: 'Time ran out', tone: 'warn' },
};

/** Evaluation and release (PLAN §8.6): a stepper Closed → Evaluated → Released, the items, and who wrote. */
export default async function EvaluatePage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea('staff');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [{ data: ev, error }, live] = await Promise.all([loadEvaluation(id), loadLiveStatus(id)]);
  if (error === 'NOT_FOUND') notFound();
  if (!ev) return <Alert tone="err">{messageForCode(error)}</Alert>;
  const t = ev.test;
  const step = t.result_phase === 'released' ? 2 : t.evaluated_at && !t.needs_reevaluation ? 1 : 0;
  const graded = ev.summary !== null;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <Link href={`/t/tests/${t.id}`} className="text-sm">
            ← {t.title}
          </Link>
          <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Evaluation</h1>
        </div>
        {t.evaluation_mode === 'instant' ? <span className={chipClass('info')}>Marked on submit</span> : null}
        <Link href={`/t/tests/${t.id}/report`} className={buttonClass('default', 'sm')}>
          {graded ? 'View report' : 'Report'}
        </Link>
      </div>

      {t.evaluation_mode === 'teacher' ? (
        <ol aria-label="Progress" className="flex flex-wrap gap-2">
          {STEPS.map((label, i) => (
            <li
              key={label}
              aria-current={i === step ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-semibold ${
                i < step
                  ? 'border-ok bg-ok-50 text-ok'
                  : i === step
                    ? 'border-ink bg-ink text-white'
                    : 'border-line text-ink-3'
              }`}
            >
              <span aria-hidden="true">{i < step ? '✓' : i + 1}</span> {label}
            </li>
          ))}
        </ol>
      ) : null}

      <section className={`${panelClass} flex flex-col gap-4 p-[18px]`} aria-labelledby="state-h">
        <h2 id="state-h" className="sr-only">
          Where this test stands
        </h2>
        <Counts ev={ev} />
        <EvaluationActions
          testId={t.id}
          canEdit={t.can_edit}
          mode={t.evaluation_mode}
          phase={t.result_phase}
          blocker={ev.blocker}
          evaluatedAt={t.evaluated_at}
          evaluatedBy={t.evaluated_by_name}
          runs={t.evaluation_runs}
          needsReevaluation={t.needs_reevaluation}
          releasedAt={t.results_released_at}
          solutionsVisible={t.solutions_visible}
          latestClose={t.latest_close}
          flagged={ev.items.filter((i) => i.flagged).length}
        />
      </section>

      {ev.summary ? <Summary summary={ev.summary} /> : null}

      <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="items-h" tabIndex={0}>
        <h2 id="items-h" className="px-[18px] pt-3.5 text-base font-semibold">
          Questions
        </h2>
        <p className="px-[18px] text-sm text-ink-3">
          {graded
            ? '“Check key?” marks questions fewer than 20% got right, or that weaker students got right more often than stronger ones.'
            : 'Statistics appear after evaluation.'}
        </p>
        <table className={tableClass}>
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Question</th>
              <th scope="col" className="text-right!">
                Correct
              </th>
              <th scope="col" className="text-right!">
                Discrimination
              </th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {ev.items.map((item) => (
              <tr
                key={item.id}
                id={`item-${item.id}`}
                className="scroll-mt-20 target:bg-warn-50"
                data-flagged={item.flagged || undefined}
              >
                <td className="tabular-nums">{item.number}</td>
                <td className="max-w-[420px]">
                  <span className="line-clamp-2">{item.stem}</span>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {item.flagged ? <span className={chipClass('bad')}>Check key?</span> : null}
                    {item.status !== 'active' ? (
                      <span className={chipClass(item.status === 'bonus' ? 'info' : 'neutral')}>
                        {item.status === 'bonus' ? 'Bonus' : 'Dropped'}
                      </span>
                    ) : null}
                    {item.key?.overridden ? <span className={chipClass('warn')}>Key corrected</span> : null}
                  </span>
                </td>
                <td className="text-right tabular-nums">
                  {item.stats.pct_correct === null ? '–' : `${item.stats.pct_correct}%`}
                </td>
                <td className="text-right tabular-nums">{item.stats.discrimination ?? '–'}</td>
                <td className="text-right">
                  {t.can_edit && t.status === 'published' ? <ItemActions testId={t.id} item={item} /> : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="who-h" tabIndex={0}>
        <h2 id="who-h" className="px-[18px] pt-3.5 text-base font-semibold">
          Students
        </h2>
        {live.data ? (
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Student</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right!">
                  Answered
                </th>
                <th scope="col" className="text-right!">
                  Left the tab
                </th>
                <th scope="col">Submitted</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {live.data.rows.map((r) => (
                <tr key={r.person_id}>
                  <td className="font-medium">
                    {r.full_name}
                    {r.roll_no ? (
                      <span className="block text-xs font-normal text-ink-3">{r.roll_no}</span>
                    ) : null}
                  </td>
                  <td>
                    <span className={chipClass(STATE[r.state].tone)}>{STATE[r.state].label}</span>
                  </td>
                  <td className="text-right tabular-nums">{r.attempt_id ? r.answered : '–'}</td>
                  <td className="text-right tabular-nums">{r.attempt_id ? r.focus_lost : '–'}</td>
                  <td className="whitespace-nowrap text-ink-3">{formatDateTime(r.submitted_at)}</td>
                  <td className="text-right">
                    {t.can_edit &&
                    r.attempt_id &&
                    (r.state === 'submitted' || r.state === 'auto_submitted') ? (
                      <ReopenDialog testId={t.id} attemptId={r.attempt_id} name={r.full_name} />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="p-[18px] text-sm text-ink-3">{messageForCode(live.error)}</p>
        )}
      </section>
    </>
  );
}

function Counts({ ev }: { ev: Evaluation }) {
  const c = ev.counts;
  const items: [string, number][] = [
    ['Assigned', c.assigned],
    ['Not started', c.not_started],
    ['Writing now', c.in_progress],
    ['Submitted', c.submitted + c.auto_submitted],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {items.map(([label, n]) => (
        <div key={label} className="rounded-md bg-mist p-3">
          <dt className="text-xs font-semibold text-ink-2">{label}</dt>
          <dd className="font-display text-2xl font-extrabold tabular-nums">{n}</dd>
        </div>
      ))}
    </dl>
  );
}

function Summary({ summary }: { summary: NonNullable<Evaluation['summary']> }) {
  const rows: [string, string][] = [
    ['Average', formatScore(summary.average)],
    ['Median', formatScore(summary.median)],
    ['Highest', formatScore(summary.highest)],
    ['Lowest', formatScore(summary.lowest)],
  ];
  return (
    <section className={`${panelClass} p-[18px]`} aria-labelledby="sum-h">
      <h2 id="sum-h" className="mb-3 text-base font-semibold">
        Scores of {summary.graded} {summary.graded === 1 ? 'student' : 'students'} (first attempts)
      </h2>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {rows.map(([label, value]) => (
          <div key={label} className="rounded-md bg-mist p-3">
            <dt className="text-xs font-semibold text-ink-2">{label}</dt>
            <dd className="font-display text-2xl font-extrabold tabular-nums">
              {value}
              <span className="text-sm text-ink-3"> / {formatScore(summary.max_score)}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
