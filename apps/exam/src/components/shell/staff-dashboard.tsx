import Link from 'next/link';
import { buttonClass, chipClass, panelClass } from '@/components/ui/styles';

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

/**
 * Staff dashboard (PLAN §8.1a). Phase 1 shell: the action queue holds pending approvals for admins;
 * closed tests, releases and live tests join it as Phases 3 to 5 land.
 */
export function StaffDashboard({
  firstName,
  pendingCount,
}: {
  firstName: string;
  pendingCount: number | null;
}) {
  const actions = pendingCount && pendingCount > 0 ? 1 : 0;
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
          <span className={chipClass(actions ? 'bad' : 'neutral')}>{actions}</span>
        </div>
        {actions ? (
          <div className="flex flex-wrap items-center gap-3 px-[18px] py-3.5">
            <div className="flex-1">
              <b>
                {pendingCount} {pendingCount === 1 ? 'person is' : 'people are'} waiting for approval
              </b>
              <div className="text-sm text-ink-3">
                They signed in with Google but weren&apos;t on any list.
              </div>
            </div>
            <Link href="/a/people" className={buttonClass('primary', 'sm')}>
              Review people
            </Link>
          </div>
        ) : (
          <p className="px-[18px] py-4 text-sm text-ink-3">
            Nothing needs you right now. Closed tests waiting for evaluation and results waiting for release
            will show up here.
          </p>
        )}
      </section>

      <div className="grid items-start gap-4 md:grid-cols-2">
        <section className={`${panelClass} p-[18px]`} aria-labelledby="live-now">
          <h2 id="live-now" className="text-base font-semibold">
            Live now
          </h2>
          <p className="mt-2 text-sm text-ink-3">No test is open right now.</p>
        </section>
        <section className={`${panelClass} p-[18px]`} aria-labelledby="upcoming">
          <h2 id="upcoming" className="text-base font-semibold">
            Upcoming
          </h2>
          <p className="mt-2 text-sm text-ink-3">No tests are scheduled.</p>
        </section>
      </div>
    </>
  );
}
