import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Histogram } from '@/components/reports/histogram';
import { Tiles } from '@/components/reports/tiles';
import { Alert } from '@/components/ui/alert';
import { buttonClass, chipClass, panelClass, tableClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { loadTestReport } from '@/lib/reports/queries';
import type { TestReport } from '@/lib/reports/types';
import { formatDuration, formatScore } from '@/lib/results/format';
import { ReportNav } from './report-nav';

export const metadata: Metadata = { title: 'Test report' };

type Ready = Extract<TestReport, { ready: true }>;

/** The test report (PLAN §8.7): tiles, distribution, sections, the student table with CSV, and who has not attempted. */
export default async function TestReportPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea('staff');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: r, error } = await loadTestReport(id);
  if (error === 'NOT_FOUND') notFound();
  if (!r) return <Alert tone="err">{messageForCode(error)}</Alert>;

  return (
    <>
      <ReportNav test={r.test} current="students" />
      {r.ready ? (
        <ReadyReport r={r} />
      ) : (
        <>
          <Tiles
            tiles={[
              { label: 'Assigned', value: String(r.counts.assigned) },
              { label: 'Submitted', value: String(r.counts.submitted) },
              { label: 'Writing now', value: String(r.counts.in_progress) },
              { label: 'Not started', value: String(r.counts.not_started) },
            ]}
          />
          <p className={`${panelClass} p-6 text-sm text-ink-2`}>
            {r.counts.submitted === 0
              ? 'Nobody has submitted this test yet. Scores and statistics appear here once it is evaluated.'
              : 'Scores and statistics appear here once the test is evaluated. '}
            {r.counts.submitted > 0 ? (
              <Link href={`/t/tests/${r.test.id}/evaluate`}>Go to evaluation</Link>
            ) : null}
          </p>
        </>
      )}
    </>
  );
}

function ReadyReport({ r }: { r: Ready }) {
  const s = r.summary;
  const max = formatScore(s.max_score);
  return (
    <>
      {r.test.needs_reevaluation ? (
        <Alert tone="warn">
          A key or question changed after the last evaluation, so these scores are out of date.{' '}
          <Link href={`/t/tests/${r.test.id}/evaluate`}>Re-evaluate</Link>
        </Alert>
      ) : null}
      <Tiles
        tiles={[
          { label: 'Attempted', value: String(s.attempted), suffix: `/ ${r.counts.assigned}` },
          { label: 'Average', value: formatScore(s.average), suffix: `/ ${max}` },
          { label: 'Median', value: formatScore(s.median), suffix: `/ ${max}` },
          { label: 'Highest', value: formatScore(s.highest), suffix: `/ ${max}` },
          { label: 'Lowest', value: formatScore(s.lowest), suffix: `/ ${max}` },
          { label: 'Average %', value: s.average_pct === null ? '–' : `${formatScore(s.average_pct)}%` },
        ]}
      />

      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <section className={`${panelClass} p-[18px]`} aria-labelledby="dist-h">
          <h2 id="dist-h" className="mb-3 text-base font-semibold">
            Score distribution
          </h2>
          <Histogram buckets={r.histogram} />
        </section>
        <section className={`${panelClass} p-[18px]`} aria-labelledby="sec-h">
          <h2 id="sec-h" className="mb-3 text-base font-semibold">
            Section averages
          </h2>
          <ul className="flex flex-col gap-3">
            {r.sections.map((sec) => {
              const pct = Number(sec.max_score) > 0 ? (Number(sec.average) / Number(sec.max_score)) * 100 : 0;
              return (
                <li key={sec.id}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span className="font-medium">{sec.title}</span>
                    <span className="tabular-nums text-ink-2">
                      {formatScore(sec.average)} / {formatScore(sec.max_score)}
                    </span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-line-2" aria-hidden="true">
                    <div
                      className="h-2 rounded-full bg-ink"
                      style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="stu-h" tabIndex={0}>
        <div className="flex flex-wrap items-center gap-3 px-[18px] pt-3.5">
          <h2 id="stu-h" className="flex-1 text-base font-semibold">
            Students (first attempts)
          </h2>
          <a href={`/t/tests/${r.test.id}/report/export`} className={buttonClass('default', 'sm')} download>
            Download CSV
          </a>
        </div>
        <table className={tableClass}>
          <thead>
            <tr>
              <th scope="col" className="text-right!">
                Rank
              </th>
              <th scope="col">Student</th>
              <th scope="col" className="text-right!">
                Score
              </th>
              <th scope="col" className="text-right!">
                Correct / wrong / blank
              </th>
              <th scope="col" className="text-right!">
                Time taken
              </th>
              <th scope="col" className="text-right!">
                Left the tab
              </th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {r.students.map((st) => (
              <tr key={st.attempt_id}>
                <td className="text-right tabular-nums">{st.rank}</td>
                <td className="font-medium">
                  <Link href={`/t/people/${st.person_id}`} className="text-ink">
                    {st.full_name}
                  </Link>
                  {st.roll_no ? (
                    <span className="block text-xs font-normal text-ink-3">{st.roll_no}</span>
                  ) : null}
                </td>
                <td className="text-right tabular-nums whitespace-nowrap">
                  {formatScore(st.score)} / {formatScore(st.max_score)}
                  {st.percentage !== null ? (
                    <span className="block text-xs text-ink-3">{formatScore(st.percentage)}%</span>
                  ) : null}
                </td>
                <td className="text-right tabular-nums">
                  {st.n_correct} / {st.n_wrong} / {st.n_unanswered}
                </td>
                <td className="text-right tabular-nums whitespace-nowrap">{formatDuration(st.time_ms)}</td>
                <td className="text-right tabular-nums">
                  {st.focus_lost > 0 ? <span className={chipClass('warn')}>{st.focus_lost}</span> : 0}
                </td>
                <td>
                  <span className={chipClass(st.status === 'submitted' ? 'ok' : 'warn')}>
                    {st.status === 'submitted' ? 'Submitted' : 'Time ran out'}
                  </span>
                  {st.attempts > 1 ? (
                    <span className="block text-xs text-ink-3">{st.attempts} attempts</span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className={`${panelClass} p-[18px]`} aria-labelledby="not-h">
        <h2 id="not-h" className="mb-2 text-base font-semibold">
          Not attempted ({r.not_attempted.length})
        </h2>
        {r.not_attempted.length === 0 ? (
          <p className="text-sm text-ink-3">Every assigned student has attempted this test.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {r.not_attempted.map((p) => (
              <li key={p.person_id}>
                <Link href={`/t/people/${p.person_id}`} className={chipClass('neutral')}>
                  {p.full_name}
                  {p.roll_no ? ` · ${p.roll_no}` : ''}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-xs text-ink-3">Evaluated {formatDateTime(r.test.evaluated_at)}.</p>
    </>
  );
}
