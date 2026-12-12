import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Alert } from '@/components/ui/alert';
import { buttonClass, panelClass, tableClass } from '@/components/ui/styles';
import { messageForAttemptCode } from '@/lib/attempt/errors';
import { type AttemptResult, loadResult } from '@/lib/attempt/queries';
import { formatDateTime } from '@/lib/format';
import { signMedia } from '@/lib/questions/queries';
import { formatDuration, formatScore, ordinal } from '@/lib/results/format';
import { ReviewList } from './review-list';

export const metadata: Metadata = { title: 'Result' };

type Visible = Extract<AttemptResult, { results: 'visible' }>;

/**
 * A student's result (PLAN §8.8). Until the score is visible the database returns only "submitted", so this page
 * cannot show more. Then: score, accuracy, time, rank, sections; the per-question review once solutions are visible.
 */
export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data: r, error } = await loadResult(id);
  if (error === 'NOT_FOUND') notFound();
  if (!r) return <Alert tone="err">{messageForAttemptCode(error)}</Alert>;
  if (r.status === 'in_progress') redirect(`/s/attempt/${r.attempt_id}`);

  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">{r.test_title}</h1>
      {r.results === 'visible' ? <Scores r={r} /> : <Awaiting r={r} />}
    </>
  );
}

function Awaiting({ r }: { r: AttemptResult }) {
  return (
    <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby="sub-h">
      <h2 id="sub-h" className="font-serif text-xl font-bold">
        {r.status === 'auto_submitted' ? 'Time ran out: your answers were submitted' : 'Submitted'}
      </h2>
      <p className="text-sm text-ink-2">
        Received {formatDateTime(r.submitted_at)}. You answered{' '}
        <strong className="tabular-nums">
          {r.answered} of {r.questions}
        </strong>{' '}
        questions.
      </p>
      <p className="text-sm text-ink-2">
        Your score and the answers appear here after your teacher evaluates the test and releases results.
      </p>
      <Link href="/s" className={`${buttonClass('ink')} self-start`}>
        Back to my tests
      </Link>
    </section>
  );
}

async function Scores({ r }: { r: Visible }) {
  const media = r.review ? await signMedia([...new Set(r.review.flatMap((i) => i.media))]) : {};
  const tiles: [string, string, string?][] = [
    ['Accuracy', r.accuracy === null ? '–' : `${r.accuracy}%`, 'of the questions you attempted'],
    [
      'Rank',
      r.rank === null ? '–' : ordinal(r.rank),
      r.participants ? `of ${r.participants}, percentile ${r.percentile ?? '–'}` : undefined,
    ],
    ['Time per question', formatDuration(r.avg_time_ms), 'on average'],
  ];
  return (
    <>
      <section
        className={`${panelClass} grid gap-5 p-[18px] md:grid-cols-[auto_1fr]`}
        aria-labelledby="score-h"
      >
        <div className="flex flex-col gap-1">
          <h2 id="score-h" className="text-sm font-semibold text-ink-2">
            Your score
          </h2>
          <p className="font-display text-5xl leading-none font-extrabold tabular-nums">
            {formatScore(r.score)}
            <span className="text-2xl text-ink-3"> / {formatScore(r.max_score)}</span>
          </p>
          <p className="text-sm text-ink-2 tabular-nums">
            {r.percentage === null ? '' : `${r.percentage}%: `}
            {r.n_correct} correct, {r.n_wrong} wrong, {r.n_unanswered} not answered
          </p>
          {r.status === 'auto_submitted' ? (
            <p className="text-xs text-ink-3">Time ran out, so your answers were submitted for you.</p>
          ) : null}
        </div>
        <dl className="grid gap-3 sm:grid-cols-3">
          {tiles.map(([label, value, note]) => (
            <div key={label} className="rounded-md bg-mist p-3">
              <dt className="text-xs font-semibold text-ink-2">{label}</dt>
              <dd className="font-display text-2xl font-extrabold tabular-nums">{value}</dd>
              {note ? <dd className="text-xs text-ink-3">{note}</dd> : null}
            </div>
          ))}
        </dl>
      </section>

      {r.sections.length > 1 ? (
        <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="sec-h" tabIndex={0}>
          <h2 id="sec-h" className="px-[18px] pt-3.5 text-base font-semibold">
            By section
          </h2>
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Section</th>
                <th scope="col" className="text-right!">
                  Score
                </th>
                <th scope="col" className="text-right!">
                  Correct
                </th>
                <th scope="col" className="text-right!">
                  Wrong
                </th>
                <th scope="col" className="text-right!">
                  Not answered
                </th>
              </tr>
            </thead>
            <tbody>
              {r.sections.map((s) => (
                <tr key={s.id}>
                  <td className="font-semibold">{s.title}</td>
                  <td className="text-right tabular-nums">
                    {formatScore(s.score)} / {formatScore(s.max_score)}
                  </td>
                  <td className="text-right tabular-nums">{s.correct}</td>
                  <td className="text-right tabular-nums">{s.wrong}</td>
                  <td className="text-right tabular-nums">{s.unanswered}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {r.solutions === 'visible' && r.review ? (
        <ReviewList items={r.review} media={media} />
      ) : (
        <Alert tone="info">
          {r.solutions === 'after_close'
            ? `Answers and explanations appear after ${formatDateTime(r.solutions_at)}, once everyone has finished.`
            : 'Your teacher has not shared the answers for this test.'}
        </Alert>
      )}

      <Link href="/s" className={`${buttonClass('default')} self-start`}>
        Back to my tests
      </Link>
    </>
  );
}
