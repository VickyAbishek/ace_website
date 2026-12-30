import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import {
  buttonClass,
  inputClass,
  labelClass,
  panelClass,
  selectClass,
  tableClass,
} from '@/components/ui/styles';
import { AUDIT_ENTITIES, auditActionLabel, auditEntityLabel } from '@/lib/audit';
import { requireArea } from '@/lib/auth/session';
import { formatDateTime, istDayRange } from '@/lib/format';
import { createClient } from '@/lib/supabase/server';

export const metadata: Metadata = { title: 'Audit log' };

const PAGE_SIZE = 50;
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v : '');

/** Append-only record of staff actions, newest first, filterable by who, what and when (PLAN §8.2). */
export default async function AuditPage({ searchParams }: Props) {
  await requireArea('admin');
  const params = await searchParams;
  const actor = /^[0-9a-f-]{36}$/.test(str(params.actor)) ? str(params.actor) : '';
  const entity = AUDIT_ENTITIES.includes(str(params.entity)) ? str(params.entity) : '';
  const from = istDayRange(str(params.from));
  const to = istDayRange(str(params.to));
  const page = Math.max(1, Math.min(1000, Number.parseInt(str(params.page), 10) || 1));

  const supabase = await createClient();
  let query = supabase
    .from('audit_log')
    .select('id, action, entity, entity_id, details, at, actor:people!audit_log_actor_id_fkey(full_name)', {
      count: 'exact',
    })
    .order('at', { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (actor) query = query.eq('actor_id', actor);
  if (entity) query = query.eq('entity', entity);
  if (from) query = query.gte('at', from.from);
  if (to) query = query.lt('at', to.to);

  const [log, staff] = await Promise.all([
    query,
    supabase.from('people').select('id, full_name').in('role', ['admin', 'teacher']).order('full_name'),
  ]);

  type Row = {
    id: number;
    action: string;
    entity: string;
    entity_id: string | null;
    details: unknown;
    at: string;
    actor: { full_name: string } | null;
  };
  const rows = (log.data ?? []) as unknown as Row[];
  const idsFor = (e: string) => [
    ...new Set(rows.filter((r) => r.entity === e && r.entity_id).map((r) => r.entity_id as string)),
  ];
  const [peopleNames, batchNames] = await Promise.all([
    idsFor('people').length
      ? supabase.from('people').select('id, full_name').in('id', idsFor('people'))
      : null,
    idsFor('batches').length ? supabase.from('batches').select('id, name').in('id', idsFor('batches')) : null,
  ]);
  const names = new Map<string, string>([
    ...(peopleNames?.data ?? []).map((p) => [p.id, p.full_name] as [string, string]),
    ...(batchNames?.data ?? []).map((b) => [b.id, b.name] as [string, string]),
  ]);
  const total = log.count ?? 0;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (n: number) => {
    const q = new URLSearchParams({
      ...(actor && { actor }),
      ...(entity && { entity }),
      ...(str(params.from) && from && { from: str(params.from) }),
      ...(str(params.to) && to && { to: str(params.to) }),
      page: String(n),
    });
    return `/a/audit?${q.toString()}`;
  };

  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Audit log</h1>
      <Form action="/a/audit" data-navigates className="flex flex-wrap items-end gap-3" aria-label="Filter the audit log">
        <div className="w-52">
          <label htmlFor="actor" className={labelClass}>
            Who
          </label>
          <select id="actor" name="actor" defaultValue={actor} className={selectClass}>
            <option value="">Anyone</option>
            {(staff.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.full_name}
              </option>
            ))}
          </select>
        </div>
        <div className="w-44">
          <label htmlFor="entity" className={labelClass}>
            What
          </label>
          <select id="entity" name="entity" defaultValue={entity} className={selectClass}>
            <option value="">Everything</option>
            {AUDIT_ENTITIES.map((e) => (
              <option key={e} value={e}>
                {auditEntityLabel(e)}
              </option>
            ))}
          </select>
        </div>
        <div className="w-40">
          <label htmlFor="from" className={labelClass}>
            From
          </label>
          <input
            id="from"
            name="from"
            type="date"
            defaultValue={from ? str(params.from) : ''}
            className={inputClass}
          />
        </div>
        <div className="w-40">
          <label htmlFor="to" className={labelClass}>
            To
          </label>
          <input
            id="to"
            name="to"
            type="date"
            defaultValue={to ? str(params.to) : ''}
            className={inputClass}
          />
        </div>
        <button type="submit" className={buttonClass()}>
          Filter
        </button>
      </Form>

      <section className={`${panelClass} relative overflow-x-auto`} aria-label="Audit entries" tabIndex={0}>
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-ink-3">No entries match these filters.</p>
        ) : (
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">When (IST)</th>
                <th scope="col">Who</th>
                <th scope="col">What</th>
                <th scope="col">Record</th>
                <th scope="col">Details</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-ink-3">{formatDateTime(r.at)}</td>
                  <td>{r.actor?.full_name ?? <span className="text-ink-3">System</span>}</td>
                  <td>{auditActionLabel(r.action)}</td>
                  <td>
                    <span className="text-ink-3">{auditEntityLabel(r.entity)}</span>
                    {r.entity_id && names.get(r.entity_id) ? (
                      <div className="font-medium">{names.get(r.entity_id)}</div>
                    ) : null}
                  </td>
                  <td className="max-w-md">
                    <code className="block truncate text-xs text-ink-3" title={JSON.stringify(r.details)}>
                      {JSON.stringify(r.details)}
                    </code>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <nav aria-label="Pages" className="flex items-center gap-3 text-sm">
        <span className="text-ink-3">
          Page {page} of {pages}, {total} entries
        </span>
        <span className="flex-1" />
        {page > 1 ? (
          <Link href={pageHref(page - 1)} className={buttonClass('default', 'sm')}>
            Newer
          </Link>
        ) : null}
        {page < pages ? (
          <Link href={pageHref(page + 1)} className={buttonClass('default', 'sm')}>
            Older
          </Link>
        ) : null}
      </nav>
    </>
  );
}
