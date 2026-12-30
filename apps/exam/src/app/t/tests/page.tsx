import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Alert } from '@/components/ui/alert';
import { buttonClass, chipClass, inputClass, panelClass, tableClass } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { listTests } from '@/lib/tests/queries';
import { PHASE_CHIP } from './phase';

export const metadata: Metadata = { title: 'Tests' };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

const VIEWS = [
  { id: undefined, label: 'All current' },
  { id: 'draft', label: 'Drafts' },
  { id: 'published', label: 'Published' },
  { id: 'archived', label: 'Archived' },
] as const;

export default async function TestsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireArea('staff');
  const params = await searchParams;
  const view = one(params.view);
  const q = one(params.q);
  const mine = one(params.mine) === '1';
  const result = await listTests({ status: view, q, mine });

  const href = (v: string | undefined) => {
    const s = new URLSearchParams();
    if (v) s.set('view', v);
    if (q) s.set('q', q);
    if (mine) s.set('mine', '1');
    const str = s.toString();
    return str ? `/t/tests?${str}` : '/t/tests';
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Tests</h1>
        <span className="flex-1" />
        <Link href="/t/tests/new" className={buttonClass('primary')}>
          New test
        </Link>
      </div>

      <nav aria-label="Test views" className="flex flex-wrap gap-1 border-b border-line">
        {VIEWS.map((v) => (
          <Link
            key={v.label}
            href={href(v.id)}
            aria-current={view === v.id ? 'page' : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-ink-3 no-underline hover:text-ink aria-[current=page]:border-brand-700 aria-[current=page]:text-ink"
          >
            {v.label}
          </Link>
        ))}
      </nav>

      <Form action="/t/tests" data-navigates className="flex flex-wrap items-center gap-2" aria-label="Search tests">
        {view ? <input type="hidden" name="view" value={view} /> : null}
        <label className="min-w-[240px] flex-1">
          <span className="sr-only">Search by title</span>
          <input name="q" defaultValue={q} placeholder="Search by title" className={inputClass} />
        </label>
        <label className="flex min-h-10 items-center gap-2 text-sm">
          <input type="checkbox" name="mine" value="1" defaultChecked={mine} /> Only mine
        </label>
        <button className={buttonClass()}>Search</button>
      </Form>

      {'error' in result ? (
        <Alert tone="err">{messageForCode(result.error)}</Alert>
      ) : result.length === 0 ? (
        <div className={`${panelClass} flex flex-col items-start gap-3 p-6`}>
          <p className="text-sm text-ink-2">
            {q || view || mine
              ? 'No tests match. Clear the search or look in another view.'
              : 'No tests yet. Build one from your question bank.'}
          </p>
          <Link href="/t/tests/new" className={buttonClass('primary', 'sm')}>
            New test
          </Link>
        </div>
      ) : (
        <div className={`${panelClass} relative overflow-x-auto`}>
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">Status</th>
                <th scope="col">Opens (IST)</th>
                <th scope="col">Questions</th>
                <th scope="col">Assigned to</th>
                <th scope="col">Owner</th>
              </tr>
            </thead>
            <tbody>
              {result.map((t) => {
                const chip = PHASE_CHIP[t.phase];
                const assigned = [
                  ...t.batches,
                  ...(t.people ? [`${t.people} ${t.people === 1 ? 'student' : 'students'}`] : []),
                ];
                return (
                  <tr key={t.id}>
                    <td>
                      <Link href={`/t/tests/${t.id}`} className="font-semibold text-ink">
                        {t.title}
                      </Link>
                      <div className="text-xs text-ink-3">
                        {[
                          t.category,
                          t.mode === 'practice' ? 'Practice' : null,
                          t.duration_minutes ? `${t.duration_minutes} min` : null,
                        ]
                          .filter(Boolean)
                          .join(', ')}
                      </div>
                    </td>
                    <td>
                      <span className={chipClass(chip.tone)}>{chip.label}</span>
                    </td>
                    <td className="whitespace-nowrap tabular-nums">{formatDateTime(t.opens_at)}</td>
                    <td className="tabular-nums">
                      {t.items}
                      <span className="text-ink-3"> · {t.total_marks} marks</span>
                    </td>
                    <td className="text-ink-2">
                      {assigned.length ? assigned.join(', ') : <span className="text-ink-3">Nobody yet</span>}
                    </td>
                    <td className="text-ink-2">{t.owner_name}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
