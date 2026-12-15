import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { HeatCell } from '@/components/reports/heat-cell';
import { Alert } from '@/components/ui/alert';
import { chipClass, panelClass, tableClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { formatDate, formatDateTime } from '@/lib/format';
import { loadBatchReport } from '@/lib/reports/queries';
import { formatScore } from '@/lib/results/format';

export const metadata: Metadata = { title: 'Batch report' };

/** The batch report (PLAN §8.7): the batch's average on each test beside everyone's, and a students × topics heatmap. */
export default async function BatchReportPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea('staff');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: r, error } = await loadBatchReport(id);
  if (error === 'NOT_FOUND') notFound();
  if (!r) return <Alert tone="err">{messageForCode(error)}</Alert>;
  const { topics } = r.heatmap;
  // Only students with evaluated answers get a heatmap row; the rest are summarised in one line.
  const rows = r.heatmap.rows.filter((p) => Object.keys(p.cells).length > 0);
  const noData = r.heatmap.rows.length - rows.length;

  return (
    <>
      <div>
        <Link href="/t/batches" className="text-sm">
          ← Batch reports
        </Link>
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">{r.batch.name}</h1>
        <p className="text-sm text-ink-3">
          {[
            r.batch.category,
            `${r.batch.students} ${r.batch.students === 1 ? 'student' : 'students'}`,
            r.batch.starts_on ? `${formatDate(r.batch.starts_on)} – ${formatDate(r.batch.ends_on)}` : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>

      <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="tests-h" tabIndex={0}>
        <h2 id="tests-h" className="px-[18px] pt-3.5 text-base font-semibold">
          Tests
        </h2>
        {r.tests.length === 0 ? (
          <p className="p-[18px] text-sm text-ink-3">No tests have been assigned to this batch yet.</p>
        ) : (
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">Opened (IST)</th>
                <th scope="col" className="text-right!">
                  Submitted
                </th>
                <th scope="col" className="text-right!">
                  Batch average
                </th>
                <th scope="col" className="text-right!">
                  Everyone
                </th>
              </tr>
            </thead>
            <tbody>
              {r.tests.map((t) => (
                <tr key={t.test_id}>
                  <td>
                    <Link href={`/t/tests/${t.test_id}/report`} className="font-semibold text-ink">
                      {t.title}
                    </Link>
                    {!t.ready ? (
                      <span className={`${chipClass('neutral')} ml-2`}>
                        {t.phase === 'awaiting'
                          ? 'Awaiting evaluation'
                          : t.phase === 'scheduled'
                            ? 'Upcoming'
                            : 'Open'}
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap text-ink-3">{formatDateTime(t.opens_at)}</td>
                  <td className="text-right tabular-nums">
                    {t.submitted} / {r.batch.students}
                  </td>
                  <td className="text-right tabular-nums whitespace-nowrap">
                    {t.batch_average === null ? (
                      '–'
                    ) : (
                      <>
                        {formatScore(t.batch_average)} / {formatScore(t.max_score)}
                        <span className="block text-xs text-ink-3">{formatScore(t.batch_pct)}%</span>
                      </>
                    )}
                  </td>
                  <td className="text-right tabular-nums text-ink-2">
                    {t.all_pct === null ? '–' : `${formatScore(t.all_pct)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="heat-h" tabIndex={0}>
        <h2 id="heat-h" className="px-[18px] pt-3.5 text-base font-semibold">
          Topic heatmap
        </h2>
        <p className="px-[18px] pb-2 text-sm text-ink-3">
          Accuracy (correct ÷ answered) per student and topic over evaluated tests. Darker is higher.
          {noData > 0 && topics.length > 0
            ? ` ${noData} ${noData === 1 ? 'student has' : 'students have'} no evaluated answers yet and ${noData === 1 ? 'is' : 'are'} not shown.`
            : ''}
        </p>
        {topics.length === 0 ? (
          <p className="px-[18px] pb-[18px] text-sm text-ink-3">Nothing evaluated yet.</p>
        ) : (
          <table className={`${tableClass} [&_td]:px-2! [&_th]:px-2!`}>
            <thead>
              <tr>
                <th scope="col">Student</th>
                {topics.map((t) => (
                  <th key={t.key} scope="col" className="min-w-20 text-center!">
                    {t.topic ?? t.subject}
                    {t.topic ? <span className="block font-normal">{t.subject}</span> : null}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="text-left text-xs font-semibold text-ink-2">
                  Whole batch
                </th>
                {topics.map((t) => (
                  <HeatCell key={t.key} accuracy={t.accuracy === null ? null : Number(t.accuracy)} />
                ))}
              </tr>
              {rows.map((p) => (
                <tr key={p.person_id}>
                  <th scope="row" className="text-left font-medium">
                    <Link href={`/t/people/${p.person_id}`} className="text-ink">
                      {p.full_name}
                    </Link>
                  </th>
                  {topics.map((t) => {
                    const c = p.cells[t.key];
                    return (
                      <HeatCell
                        key={t.key}
                        accuracy={c && c.accuracy !== null ? Number(c.accuracy) : null}
                        answered={c?.answered ?? 0}
                      />
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
