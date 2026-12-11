import type { Metadata } from 'next';
import Link from 'next/link';
import { chipClass, panelClass, tableClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { formatDate } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { CreateBatchForm } from './batch-forms';

export const metadata: Metadata = { title: 'Batches' };

export default async function BatchesPage() {
  await requireArea('admin');
  const supabase = await createClient();
  const [batches, categories] = await Promise.all([
    supabase
      .from('batches')
      .select('id, name, starts_on, ends_on, archived_at, exam_categories(name), batch_members(count)')
      .order('archived_at', { nullsFirst: true })
      .order('name'),
    supabase.from('exam_categories').select('id, name').is('archived_at', null).order('position'),
  ]);

  type Row = {
    id: string;
    name: string;
    starts_on: string | null;
    ends_on: string | null;
    archived_at: string | null;
    exam_categories: { name: string } | null;
    batch_members: { count: number }[];
  };
  const rows = (batches.data ?? []) as unknown as Row[];

  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Batches</h1>
      <section className={`${panelClass} relative overflow-x-auto`} aria-label="All batches" tabIndex={0}>
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-ink-3">No batches yet. Create the first one below.</p>
        ) : (
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Batch</th>
                <th scope="col">Exam category</th>
                <th scope="col">Dates</th>
                <th scope="col">Members</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id} className={b.archived_at ? 'text-ink-3' : undefined}>
                  <td>
                    <Link href={`/a/batches/${b.id}`} className="font-semibold text-ink underline">
                      {b.name}
                    </Link>
                    {b.archived_at ? <span className={`ml-2 ${chipClass()}`}>Archived</span> : null}
                  </td>
                  <td>{b.exam_categories?.name ?? '—'}</td>
                  <td className="whitespace-nowrap">
                    {formatDate(b.starts_on)} – {formatDate(b.ends_on)}
                  </td>
                  <td className="tabular-nums">{b.batch_members[0]?.count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby="new-batch">
        <h2 id="new-batch" className="text-base font-semibold">
          New batch
        </h2>
        <CreateBatchForm categories={categories.data ?? []} />
      </section>
    </>
  );
}
