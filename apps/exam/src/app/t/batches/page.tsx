import type { Metadata } from 'next';
import Link from 'next/link';
import { chipClass, panelClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { loadReportBatches } from '@/lib/reports/queries';

export const metadata: Metadata = { title: 'Batch reports' };

/** Batch reports (PLAN §8.7): the batches a teacher belongs to; admins see every batch. */
export default async function BatchReportsPage() {
  const me = await requireArea('staff');
  const batches = await loadReportBatches(me.personId, me.role === 'admin');
  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Batch reports</h1>
      {batches.length === 0 ? (
        <p className={`${panelClass} p-6 text-sm text-ink-2`}>
          You are not in any batch yet. An admin adds teachers to batches on the Batches page.
        </p>
      ) : (
        <ul className={`${panelClass} divide-y divide-line-2`}>
          {batches.map((b) => (
            <li key={b.id} className="flex items-center gap-2 px-[18px] py-3">
              <Link href={`/t/batches/${b.id}`} className="flex-1 font-semibold text-ink">
                {b.name}
              </Link>
              {b.archived_at ? <span className={chipClass('neutral')}>Archived</span> : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
