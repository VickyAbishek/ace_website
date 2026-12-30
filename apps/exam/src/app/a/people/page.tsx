import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import {
  buttonClass,
  chipClass,
  inputClass,
  panelClass,
  selectClass,
  tableClass,
} from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { formatDateTime } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';
import { AddPersonDialog } from './add-person';
import { ApproveControls, ManageDialog } from './person-controls';

export const metadata: Metadata = { title: 'People' };

const TABS = [
  { key: 'pending', label: 'Waiting for approval' },
  { key: 'students', label: 'Students' },
  { key: 'staff', label: 'Staff' },
  { key: 'disabled', label: 'Disabled' },
] as const;
type TabKey = (typeof TABS)[number]['key'];
const PAGE_SIZE = 200;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Search text goes into a PostgREST `or` filter, so keep only characters that cannot change its syntax. */
function cleanSearch(q: string | undefined): string {
  return (q ?? '')
    .replace(/[^\p{L}\p{N}@._ +-]/gu, '')
    .trim()
    .slice(0, 60);
}

export default async function PeoplePage({ searchParams }: Props) {
  const me = await requireArea('admin');
  const params = await searchParams;
  const tab: TabKey = TABS.some((t) => t.key === params.tab) ? (params.tab as TabKey) : 'pending';
  const q = cleanSearch(typeof params.q === 'string' ? params.q : undefined);
  const batchFilter =
    typeof params.batch === 'string' && /^[0-9a-f-]{36}$/.test(params.batch) ? params.batch : '';

  const supabase = await createClient();
  const countFor = (key: TabKey) => {
    const base = supabase.from('people').select('id', { count: 'exact', head: true });
    if (key === 'pending') return base.eq('status', 'pending');
    if (key === 'disabled') return base.eq('status', 'disabled');
    if (key === 'students') return base.eq('status', 'active').eq('role', 'student');
    return base.eq('status', 'active').in('role', ['teacher', 'admin']);
  };

  const select =
    'id, email, full_name, roll_no, role, status, status_reason, last_login_at, created_at, batch_members(batches(id, name))' +
    (batchFilter ? ', filter:batch_members!inner(batch_id)' : '');
  let list = supabase
    .from('people')
    .select(select)
    .order('created_at', { ascending: tab !== 'pending' ? true : false })
    .limit(PAGE_SIZE);
  if (tab === 'pending') list = list.eq('status', 'pending');
  if (tab === 'disabled') list = list.eq('status', 'disabled');
  if (tab === 'students') list = list.eq('status', 'active').eq('role', 'student');
  if (tab === 'staff') list = list.eq('status', 'active').in('role', ['teacher', 'admin']);
  if (q) list = list.or(`full_name.ilike.*${q}*,email.ilike.*${q}*,roll_no.ilike.*${q}*`);
  if (batchFilter) list = list.eq('filter.batch_id', batchFilter);

  const [counts, people, batches] = await Promise.all([
    Promise.all(TABS.map((t) => countFor(t.key))),
    list,
    supabase.from('batches').select('id, name').is('archived_at', null).order('name'),
  ]);

  type Row = {
    id: string;
    email: string;
    full_name: string;
    roll_no: string | null;
    role: string;
    status: string;
    status_reason: string | null;
    last_login_at: string | null;
    created_at: string;
    batch_members: { batches: { id: string; name: string } | null }[];
  };
  const rows = (people.data ?? []) as unknown as Row[];
  const batchOptions = batches.data ?? [];
  const tabHref = (key: TabKey) => `/a/people?tab=${key}${q ? `&q=${encodeURIComponent(q)}` : ''}`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">People</h1>
        <span className="flex-1" />
        <Link href="/a/people/import" className={buttonClass()}>
          Add from CSV
        </Link>
        <AddPersonDialog batches={batchOptions} />
      </div>

      <nav
        aria-label="People lists"
        className="flex gap-0.5 relative overflow-x-auto overflow-y-hidden border-b border-line"
      >
        {TABS.map((t, i) => (
          <Link
            key={t.key}
            href={tabHref(t.key)}
            aria-current={tab === t.key ? 'page' : undefined}
            className="-mb-px border-b-2 border-transparent px-3.5 py-2.5 font-semibold whitespace-nowrap text-ink-3 no-underline aria-[current=page]:border-ink aria-[current=page]:text-ink"
          >
            {t.label} <span className="tabular-nums">({counts[i]?.count ?? 0})</span>
          </Link>
        ))}
      </nav>

      <Form action="/a/people" data-navigates className="flex flex-wrap items-end gap-2" role="search">
        <input type="hidden" name="tab" value={tab} />
        <div className="w-full max-w-xs">
          <label htmlFor="q" className="sr-only">
            Search by name, email or roll number
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search name, email or roll no."
            className={inputClass}
          />
        </div>
        <div className="w-56">
          <label htmlFor="batch" className="sr-only">
            Filter by batch
          </label>
          <select id="batch" name="batch" defaultValue={batchFilter} className={selectClass}>
            <option value="">All batches</option>
            {batchOptions.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className={buttonClass()}>
          Search
        </button>
      </Form>

      {tab === 'pending' ? (
        <Alert tone="info">
          <span>
            These people signed in with Google but weren&apos;t on any list. Approve only people you
            recognise.
          </span>
        </Alert>
      ) : null}

      <section className={`${panelClass} relative overflow-x-auto`} aria-label="People" tabIndex={0}>
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-ink-3">
            {q || batchFilter
              ? 'Nobody matches this search.'
              : tab === 'pending'
                ? 'Nobody is waiting. New Google sign-ins from people not on a list appear here.'
                : 'Nobody here yet. Add people one by one or from a CSV file.'}
          </p>
        ) : (
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Google email</th>
                {tab === 'pending' ? (
                  <>
                    <th scope="col">Signed in</th>
                    <th scope="col">Approve as</th>
                  </>
                ) : (
                  <>
                    <th scope="col">Roll no.</th>
                    <th scope="col">Batches</th>
                    <th scope="col">{tab === 'disabled' ? 'Message' : 'Last sign-in'}</th>
                    <th scope="col">
                      <span className="sr-only">Actions</span>
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.full_name}</b>
                    {tab === 'staff' ? (
                      <span className={`ml-2 ${chipClass(p.role === 'admin' ? 'brand' : 'info')}`}>
                        {p.role === 'admin' ? 'Admin' : 'Teacher'}
                      </span>
                    ) : null}
                  </td>
                  <td className="break-all">{p.email}</td>
                  {tab === 'pending' ? (
                    <>
                      <td className="whitespace-nowrap">{formatDateTime(p.last_login_at ?? p.created_at)}</td>
                      <td>
                        <ApproveControls person={p} batches={batchOptions} />
                      </td>
                    </>
                  ) : (
                    <>
                      <td>{p.roll_no ?? '—'}</td>
                      <td>
                        {p.batch_members
                          .map((m) => m.batches?.name)
                          .filter(Boolean)
                          .join(', ') || '—'}
                      </td>
                      <td className="text-ink-3">
                        {tab === 'disabled'
                          ? (p.status_reason ?? '—')
                          : p.last_login_at
                            ? formatDateTime(p.last_login_at)
                            : 'Never'}
                      </td>
                      <td className="text-right">
                        <ManageDialog person={p} isSelf={p.id === me.personId} />
                      </td>
                    </>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      {rows.length === PAGE_SIZE ? (
        <p className="text-sm text-ink-3">
          Showing the first {PAGE_SIZE}. Search or filter by batch to find someone.
        </p>
      ) : null}
    </>
  );
}
