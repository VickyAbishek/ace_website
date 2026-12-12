import type { Metadata } from 'next';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { buttonClass, chipClass, panelClass, tableClass } from '@/components/ui/styles';
import { messageForAttemptCode } from '@/lib/attempt/errors';
import { loadDashboard, type StudentTest } from '@/lib/attempt/queries';
import { requireArea } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { formatScore } from '@/lib/results/format';
import { describeRules, describeWindow } from './describe';

export const metadata: Metadata = { title: 'My tests' };

/** Student home (PLAN §8.8): what is open now, what is coming, and what is done. */
export default async function StudentHome() {
  const me = await requireArea('student');
  const { data, error } = await loadDashboard();
  const tests = data?.tests ?? [];
  const now = data?.server_now ?? new Date().toISOString();
  const live = tests.filter((t) => t.state === 'in_progress' || t.state === 'open');
  const upcoming = tests.filter((t) => t.state === 'upcoming');
  const done = tests.filter((t) => t.attempts_used > 0 && t.last_attempt_id);
  const missed = tests.filter((t) => t.state === 'missed');

  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">
        Hello, {(me.fullName ?? '').split(' ')[0]}
      </h1>
      {error ? <Alert tone="err">{messageForAttemptCode(error)}</Alert> : null}

      {live.length ? (
        <section aria-labelledby="now-h" className="flex flex-col gap-3">
          <h2 id="now-h" className="text-base font-semibold">
            Open now
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            {live.map((t) => (
              <LiveCard key={t.id} t={t} now={now} />
            ))}
          </div>
        </section>
      ) : null}

      <section className={`${panelClass} flex flex-col`} aria-labelledby="up-h">
        <h2 id="up-h" className="p-[18px] pb-2 text-base font-semibold">
          Upcoming
        </h2>
        {upcoming.length ? (
          <ul className="flex flex-col">
            {upcoming.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t border-line-2 px-[18px] py-3"
              >
                <span className="font-semibold">{t.title}</span>
                <span className="text-sm text-ink-3">{describeWindow(t, now)}</span>
                <span className="w-full text-sm text-ink-3">{describeRules(t)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-[18px] pb-[18px] text-sm text-ink-3">
            {tests.length
              ? 'Nothing scheduled. New tests appear here with their date and time.'
              : 'No tests yet. When your teacher assigns one, it appears here with its date and time.'}
          </p>
        )}
      </section>

      {done.length ? (
        <section className={`${panelClass} relative overflow-x-auto`} aria-labelledby="done-h" tabIndex={0}>
          <h2 id="done-h" className="p-[18px] pb-2 text-base font-semibold">
            Completed
          </h2>
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">Submitted</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {done.map((t) => (
                <tr key={t.id}>
                  <td className="font-medium">{t.title}</td>
                  <td className="whitespace-nowrap text-ink-3">
                    {formatDateTime(t.last_submitted_at)}
                    {t.last_status === 'auto_submitted' ? ' (time ran out)' : ''}
                  </td>
                  <td>
                    <Link href={`/s/results/${t.last_attempt_id}`} className="text-sm">
                      {t.last_result ? (
                        <span className="font-semibold tabular-nums">
                          {formatScore(t.last_result.score)} / {formatScore(t.last_result.max_score)}
                        </span>
                      ) : (
                        'Awaiting results'
                      )}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}

      {missed.length ? (
        <section className={`${panelClass} flex flex-col`} aria-labelledby="missed-h">
          <h2 id="missed-h" className="p-[18px] pb-2 text-base font-semibold">
            Missed
          </h2>
          <ul>
            {missed.map((t) => (
              <li key={t.id} className="border-t border-line-2 px-[18px] py-3 text-sm">
                <span className="font-semibold">{t.title}</span>{' '}
                <span className="text-ink-3">closed {formatDateTime(t.closes_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

function LiveCard({ t, now }: { t: StudentTest; now: string }) {
  const resuming = t.state === 'in_progress';
  return (
    <article className={`${panelClass} flex flex-col gap-2 p-[18px]`} aria-labelledby={`t-${t.id}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={chipClass(resuming ? 'warn' : 'ok')}>{resuming ? 'In progress' : 'Open'}</span>
        {t.mode === 'practice' ? <span className={chipClass('info')}>Practice</span> : null}
        <span className="text-xs text-ink-3">{describeWindow(t, now)}</span>
      </div>
      <h3 id={`t-${t.id}`} className="font-serif text-xl font-bold">
        {t.title}
      </h3>
      <p className="text-sm text-ink-2">{describeRules(t)}</p>
      {resuming ? (
        <p className="text-sm text-ink-3 tabular-nums">
          {t.live_answered ?? 0} answered · {t.questions - (t.live_answered ?? 0)} to go
          {t.live_deadline_at ? ` · ends ${formatDateTime(t.live_deadline_at)}` : ''}
        </p>
      ) : null}
      <div className="mt-1">
        <Link
          href={resuming ? `/s/attempt/${t.live_attempt_id}` : `/s/tests/${t.id}`}
          className={buttonClass(resuming ? 'primary' : 'ink', 'lg')}
        >
          {resuming
            ? 'Resume test'
            : t.attempts_used > 0
              ? 'Start again'
              : t.mode === 'practice'
                ? 'Start practice'
                : 'Start test'}
        </Link>
      </div>
    </article>
  );
}
