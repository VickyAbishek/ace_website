import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Tiles } from '@/components/reports/tiles';
import { TrendLine } from '@/components/reports/trend-line';
import { Alert } from '@/components/ui/alert';
import { chipClass, panelClass, tableClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { loadPersonReport } from '@/lib/reports/queries';
import type { PersonTestRow } from '@/lib/reports/types';
import { formatScore } from '@/lib/results/format';

export const metadata: Metadata = { title: 'Student report' };

const STATE: Record<PersonTestRow['state'], { label: string; tone: Parameters<typeof chipClass>[0] }> = {
  graded: { label: 'Scored', tone: 'ok' },
  pending: { label: 'Awaiting evaluation', tone: 'warn' },
  missed: { label: 'Missed', tone: 'bad' },
};

/** The student report (PLAN §8.7): score trend across tests, subject and topic accuracy, and every attempt. */
export default async function PersonReportPage({ params }: { params: Promise<{ id: string }> }) {
  await requireArea('staff');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: r, error } = await loadPersonReport(id);
  if (error === 'NOT_FOUND') notFound();
  if (!r) return <Alert tone="err">{messageForCode(error)}</Alert>;

  const graded = r.tests.filter((t) => t.state === 'graded' && t.percentage !== null);
  const trend = [...graded].reverse().map((t) => ({ label: t.title, pct: Number(t.percentage) }));
  const avg = graded.length ? graded.reduce((s, t) => s + Number(t.percentage), 0) / graded.length : null;
  const missed = r.tests.filter((t) => t.state === 'missed').length;

  return (
    <>
      <div>
        <Link href="/t/results" className="text-sm">
          ← Results
        </Link>
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">
          {r.person.full_name}
        </h1>
        <p className="text-sm text-ink-3">
          {[r.person.roll_no, r.person.batches.map((b) => b.name).join(', ') || 'No batch']
            .filter(Boolean)
            .join(' · ')}
          {r.person.status !== 'active' ? (
            <span className={`${chipClass('neutral')} ml-2`}>
              {r.person.status === 'disabled' ? 'Disabled' : 'Pending'}
            </span>
          ) : null}
        </p>
      </div>

      <Tiles
        tiles={[
          { label: 'Tests scored', value: String(graded.length) },
          { label: 'Average %', value: avg === null ? '–' : `${formatScore(Math.round(avg * 10) / 10)}%` },
          { label: 'Latest %', value: trend.length ? `${formatScore(trend[trend.length - 1]!.pct)}%` : '–' },
          { label: 'Missed', value: String(missed) },
        ]}
      />

      {trend.length >= 2 ? (
        <section className={`${panelClass} p-[18px]`} aria-labelledby="trend-h">
          <h2 id="trend-h" className="mb-2 text-base font-semibold">
            Score trend
          </h2>
          <TrendLine points={trend} />
        </section>
      ) : null}

      <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="tests-h" tabIndex={0}>
        <h2 id="tests-h" className="px-[18px] pt-3.5 text-base font-semibold">
          Tests
        </h2>
        {r.tests.length === 0 ? (
          <p className="p-[18px] text-sm text-ink-3">No tests yet that you can see.</p>
        ) : (
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">Date (IST)</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right!">
                  Score
                </th>
                <th scope="col" className="text-right!">
                  Rank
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
                    {t.attempts > 1 ? (
                      <span className="block text-xs text-ink-3">{t.attempts} attempts</span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap text-ink-3">{formatDateTime(t.sort_at)}</td>
                  <td>
                    <span className={chipClass(STATE[t.state].tone)}>{STATE[t.state].label}</span>
                  </td>
                  <td className="text-right tabular-nums whitespace-nowrap">
                    {t.state === 'graded' ? (
                      <>
                        {formatScore(t.score)} / {formatScore(t.max_score)}
                        <span className="block text-xs text-ink-3">{formatScore(t.percentage)}%</span>
                      </>
                    ) : (
                      '–'
                    )}
                  </td>
                  <td className="text-right tabular-nums">
                    {t.rank !== null ? `${t.rank} of ${t.participants}` : '–'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="topics-h" tabIndex={0}>
        <h2 id="topics-h" className="px-[18px] pt-3.5 text-base font-semibold">
          Accuracy by subject and topic
        </h2>
        <p className="px-[18px] text-sm text-ink-3">Over evaluated tests; accuracy is correct ÷ answered.</p>
        {r.topics.length === 0 ? (
          <p className="p-[18px] text-sm text-ink-3">Nothing evaluated yet.</p>
        ) : (
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Subject</th>
                <th scope="col">Topic</th>
                <th scope="col" className="text-right!">
                  Questions
                </th>
                <th scope="col" className="text-right!">
                  Correct / wrong / skipped
                </th>
                <th scope="col" className="text-right!">
                  Accuracy
                </th>
              </tr>
            </thead>
            <tbody>
              {r.topics.map((t) => (
                <tr key={`${t.subject}:${t.topic ?? ''}`}>
                  <td className="font-medium">{t.subject}</td>
                  <td className="text-ink-2">{t.topic ?? 'No topic'}</td>
                  <td className="text-right tabular-nums">{t.questions}</td>
                  <td className="text-right tabular-nums">
                    {t.correct} / {t.wrong} / {t.skipped}
                  </td>
                  <td className="text-right tabular-nums">
                    {t.accuracy === null ? '–' : `${formatScore(t.accuracy)}%`}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}
