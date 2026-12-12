import Link from 'next/link';
import { buttonClass, chipClass, panelClass } from '@/components/ui/styles';
import { formatDateTime } from '@/lib/format';
import type { StaffDashboard as Data } from '@/lib/results/queries';

function greeting(now: Date): string {
  const hour = Number(
    new Intl.DateTimeFormat('en-IN', { hour: 'numeric', hourCycle: 'h23', timeZone: 'Asia/Kolkata' }).format(
      now,
    ),
  );
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const ACTION = {
  evaluate: { title: 'Waiting for evaluation', button: 'Evaluate', tone: 'warn' },
  reevaluate: { title: 'Needs re-evaluation', button: 'Re-evaluate', tone: 'bad' },
  release: { title: 'Evaluated, not released', button: 'Review and release', tone: 'info' },
} as const;

/**
 * Staff dashboard (PLAN §8.1a): what needs the teacher first (closed tests to evaluate, results to release,
 * re-runs after a key fix, and for admins people waiting for approval), then live, upcoming and recent releases.
 */
export function StaffDashboard({ firstName, data }: { firstName: string; data: Data | null }) {
  const pending = data?.pending_people ?? 0;
  const actions = data?.actions ?? [];
  const count = actions.length + (pending > 0 ? 1 : 0);
  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">
        {greeting(new Date())}, {firstName}
      </h1>

      <section className={`${panelClass} overflow-hidden`} aria-labelledby="needs-action">
        <div className="flex items-center gap-2.5 border-b border-line-2 px-[18px] py-3.5">
          <h2 id="needs-action" className="text-base font-semibold">
            Needs your action
          </h2>
          <span className={chipClass(count ? 'bad' : 'neutral')}>{count}</span>
        </div>
        {count === 0 ? (
          <p className="px-[18px] py-4 text-sm text-ink-3">
            Nothing needs you right now. Closed tests waiting for evaluation and results waiting for release
            show up here.
          </p>
        ) : (
          <ul className="divide-y divide-line-2">
            {pending > 0 ? (
              <li className="flex flex-wrap items-center gap-3 px-[18px] py-3.5">
                <div className="flex-1">
                  <b>
                    {pending} {pending === 1 ? 'person is' : 'people are'} waiting for approval
                  </b>
                  <div className="text-sm text-ink-3">
                    They signed in with Google but weren&apos;t on any list.
                  </div>
                </div>
                <Link href="/a/people" className={buttonClass('primary', 'sm')}>
                  Review people
                </Link>
              </li>
            ) : null}
            {actions.map((a) => {
              const k = ACTION[a.kind];
              return (
                <li key={a.test_id} className="flex flex-wrap items-center gap-3 px-[18px] py-3.5">
                  <div className="min-w-0 flex-1">
                    <b>{a.title}</b>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-ink-3">
                      <span className={chipClass(k.tone)}>{k.title}</span>
                      <span>
                        {a.submitted} {a.submitted === 1 ? 'submission' : 'submissions'}
                      </span>
                    </div>
                  </div>
                  <Link
                    href={`/t/tests/${a.test_id}/evaluate`}
                    className={buttonClass(a.can_edit ? 'primary' : 'default', 'sm')}
                  >
                    {a.can_edit ? k.button : 'View'}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className={`${panelClass} p-[18px]`} aria-labelledby="live-now">
          <h2 id="live-now" className="text-base font-semibold">
            Live now
          </h2>
          {data?.live.length ? (
            <ul className="mt-2 flex flex-col gap-2">
              {data.live.map((t) => (
                <li key={t.test_id} className="text-sm">
                  <Link href={`/t/tests/${t.test_id}/evaluate`} className="font-semibold">
                    {t.title}
                  </Link>
                  <div className="text-ink-3 tabular-nums">
                    {t.in_progress} writing, {t.submitted} submitted
                    {t.closes_at ? `. Closes ${formatDateTime(t.closes_at)}` : ''}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-3">No test is open right now.</p>
          )}
        </section>
        <section className={`${panelClass} p-[18px]`} aria-labelledby="upcoming">
          <h2 id="upcoming" className="text-base font-semibold">
            Upcoming
          </h2>
          {data?.upcoming.length ? (
            <ul className="mt-2 flex flex-col gap-2">
              {data.upcoming.map((t) => (
                <li key={t.test_id} className="text-sm">
                  <Link href={`/t/tests/${t.test_id}`} className="font-semibold">
                    {t.title}
                  </Link>
                  <div className="text-ink-3">Opens {formatDateTime(t.opens_at)}</div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-ink-3">No tests are scheduled.</p>
          )}
        </section>
      </div>

      {data?.released.length ? (
        <section className={`${panelClass} p-[18px]`} aria-labelledby="released">
          <h2 id="released" className="text-base font-semibold">
            Recently released
          </h2>
          <ul className="mt-2 flex flex-col gap-2">
            {data.released.map((t) => (
              <li key={t.test_id} className="text-sm">
                <Link href={`/t/tests/${t.test_id}/evaluate`} className="font-semibold">
                  {t.title}
                </Link>
                <span className="text-ink-3"> · released {formatDateTime(t.results_released_at)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
