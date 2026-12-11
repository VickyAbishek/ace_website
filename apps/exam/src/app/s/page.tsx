import type { Metadata } from 'next';
import { panelClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';

export const metadata: Metadata = { title: 'My tests' };

/** Student home. Tests assigned to the student appear here from Phase 4 (student_dashboard RPC). */
export default async function StudentHome() {
  const me = await requireArea('student');
  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">
        Hello, {(me.fullName ?? '').split(' ')[0]}
      </h1>
      <section className={`${panelClass} p-[18px]`} aria-labelledby="my-tests">
        <h2 id="my-tests" className="text-base font-semibold">
          Your tests
        </h2>
        <p className="mt-2 text-sm text-ink-3">
          No tests yet. When your teacher assigns one, it appears here with its date and time.
        </p>
      </section>
    </>
  );
}
