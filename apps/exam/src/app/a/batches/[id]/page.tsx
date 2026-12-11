import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { chipClass, panelClass, tableClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { createClient } from '@/lib/supabase/server';
import { AddMemberForm, ArchiveBatchForm, EditBatchForm, RemoveMemberButton } from '../batch-forms';

export const metadata: Metadata = { title: 'Batch' };

type Props = { params: Promise<{ id: string }> };

export default async function BatchPage({ params }: Props) {
  await requireArea('admin');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();

  const supabase = await createClient();
  const [batch, members, categories, people] = await Promise.all([
    supabase
      .from('batches')
      .select('id, name, category_id, starts_on, ends_on, archived_at')
      .eq('id', id)
      .maybeSingle(),
    supabase
      .from('batch_members')
      .select('person_id, people(full_name, email, role, status, roll_no)')
      .eq('batch_id', id),
    supabase.from('exam_categories').select('id, name').order('position'),
    supabase.from('people').select('email').eq('status', 'active').order('email').limit(1000),
  ]);
  const b = batch.data;
  if (!b) notFound();

  type Member = {
    person_id: string;
    people: { full_name: string; email: string; role: string; status: string; roll_no: string | null } | null;
  };
  const list = ((members.data ?? []) as unknown as Member[]).sort(
    (a, b) =>
      Number(a.people?.role === 'student') - Number(b.people?.role === 'student') ||
      (a.people?.full_name ?? '').localeCompare(b.people?.full_name ?? ''),
  );
  const memberEmails = new Set(list.map((m) => m.people?.email));
  const candidates = (people.data ?? []).map((p) => p.email).filter((e) => !memberEmails.has(e));

  return (
    <>
      <div>
        <Link href="/a/batches" className="text-sm text-ink-3 underline">
          Batches
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">{b.name}</h1>
          {b.archived_at ? <span className={chipClass()}>Archived</span> : null}
        </div>
      </div>

      <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby="details">
        <h2 id="details" className="text-base font-semibold">
          Details
        </h2>
        <EditBatchForm batch={b} categories={categories.data ?? []} />
        <div className="border-t border-line-2 pt-3">
          <ArchiveBatchForm id={b.id} archived={Boolean(b.archived_at)} />
        </div>
      </section>

      <section className={`${panelClass} overflow-hidden`} aria-labelledby="members">
        <div className="flex items-center gap-2.5 border-b border-line-2 px-[18px] py-3.5">
          <h2 id="members" className="text-base font-semibold">
            Members
          </h2>
          <span className={chipClass()}>{list.length}</span>
        </div>
        <div className="border-b border-line-2 p-[18px]">
          <AddMemberForm batchId={b.id} emails={candidates} />
        </div>
        {list.length === 0 ? (
          <p className="p-5 text-sm text-ink-3">No members yet. Add a teacher first, then the students.</p>
        ) : (
          <div className="relative overflow-x-auto" role="region" aria-label="Batch members" tabIndex={0}>
            <table className={tableClass}>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Email</th>
                  <th scope="col">Role</th>
                  <th scope="col">Roll no.</th>
                  <th scope="col">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((m) => (
                  <tr key={m.person_id}>
                    <td>
                      <b>{m.people?.full_name}</b>
                      {m.people?.status !== 'active' ? (
                        <span className={`ml-2 ${chipClass('bad')}`}>Disabled</span>
                      ) : null}
                    </td>
                    <td className="break-all">{m.people?.email}</td>
                    <td className="capitalize">{m.people?.role}</td>
                    <td>{m.people?.roll_no ?? '—'}</td>
                    <td className="text-right">
                      <RemoveMemberButton
                        batchId={b.id}
                        personId={m.person_id}
                        name={m.people?.full_name ?? 'this person'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
