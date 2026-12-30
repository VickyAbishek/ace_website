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
import type { Tone } from '@/components/ui/styles';
import { requireArea } from '@/lib/auth/session';
import { messageForCode } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { loadTaxonomy } from '@/lib/questions/queries';
import { findStudents } from '@/lib/reports/queries';
import { formatScore } from '@/lib/results/format';
import { type ResultPhase, listResults } from '@/lib/results/queries';
import { loadBatches } from '@/lib/tests/queries';

export const metadata: Metadata = { title: 'Results' };

type Search = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
const uuid = (v: string | undefined) => (v && /^[0-9a-f-]{36}$/i.test(v) ? v : undefined);

const VIEWS = [
  { id: undefined, label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'awaiting', label: 'Awaiting evaluation' },
  { id: 'evaluated', label: 'Evaluated' },
  { id: 'released', label: 'Released' },
] as const;

const PHASE: Partial<Record<ResultPhase, { label: string; tone: Tone }>> = {
  scheduled: { label: 'Scheduled', tone: 'neutral' },
  open: { label: 'Open', tone: 'ok' },
  awaiting: { label: 'Awaiting evaluation', tone: 'warn' },
  evaluated: { label: 'Evaluated', tone: 'info' },
  released: { label: 'Released', tone: 'ok' },
};

/** The Results hub (PLAN §8.1a): every published test the teacher can see, by where its results stand. */
export default async function ResultsPage({ searchParams }: { searchParams: Promise<Search> }) {
  await requireArea('staff');
  const params = await searchParams;
  const phase = VIEWS.find((v) => v.id === one(params.phase))?.id;
  const q = one(params.q);
  const category = uuid(one(params.category));
  const batch = uuid(one(params.batch));
  const student = one(params.student)?.slice(0, 100);
  const [result, taxonomy, batches, students] = await Promise.all([
    listResults({ phase, q, category_id: category, batch_id: batch }),
    loadTaxonomy(),
    loadBatches(),
    student ? findStudents(student) : Promise.resolve(null),
  ]);

  const href = (p: string | undefined) => {
    const s = new URLSearchParams();
    if (p) s.set('phase', p);
    if (q) s.set('q', q);
    if (category) s.set('category', category);
    if (batch) s.set('batch', batch);
    const str = s.toString();
    return str ? `/t/results?${str}` : '/t/results';
  };

  return (
    <>
      <h1 className="font-serif text-[28px] leading-tight font-bold tracking-tight">Results</h1>

      <section className={`${panelClass} flex flex-col gap-3 p-[18px]`} aria-labelledby="lookup-h">
        <h2 id="lookup-h" className="text-base font-semibold">
          Find a student
        </h2>
        <Form action="/t/results" data-navigates className="flex flex-wrap gap-2" role="search" aria-label="Find a student">
          <label className="min-w-[220px] flex-1">
            <span className="sr-only">Name, roll number or email</span>
            <input
              name="student"
              defaultValue={student}
              placeholder="Name, roll number or email"
              minLength={2}
              className={inputClass}
            />
          </label>
          <button className={buttonClass()}>Find</button>
        </Form>
        {students ? (
          !students.data ? (
            <Alert tone="err">{messageForCode(students.error)}</Alert>
          ) : students.data.rows.length === 0 ? (
            <p className="text-sm text-ink-3">No student you can see matches “{student}”.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line-2">
              {students.data.rows.map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline gap-x-2 py-2">
                  <Link href={`/t/people/${p.id}`} className="font-semibold text-ink">
                    {p.full_name}
                  </Link>
                  <span className="text-sm text-ink-3">
                    {[p.roll_no, p.batches.join(', ')].filter(Boolean).join(' · ')}
                  </span>
                </li>
              ))}
            </ul>
          )
        ) : null}
      </section>

      <nav aria-label="Result views" className="flex flex-wrap gap-1 border-b border-line">
        {VIEWS.map((v) => (
          <Link
            key={v.label}
            href={href(v.id)}
            aria-current={phase === v.id ? 'page' : undefined}
            className="-mb-px border-b-2 border-transparent px-3 py-2 text-sm font-semibold text-ink-3 no-underline hover:text-ink aria-[current=page]:border-brand-700 aria-[current=page]:text-ink"
          >
            {v.label}
          </Link>
        ))}
      </nav>

      <Form action="/t/results" data-navigates className="flex flex-wrap items-end gap-2" aria-label="Filter results">
        {phase ? <input type="hidden" name="phase" value={phase} /> : null}
        <label className="min-w-[220px] flex-1">
          <span className="sr-only">Search by title</span>
          <input name="q" defaultValue={q} placeholder="Search by title" className={inputClass} />
        </label>
        <label className="min-w-[180px]">
          <span className="sr-only">Exam category</span>
          <select name="category" defaultValue={category ?? ''} className={selectClass}>
            <option value="">All categories</option>
            {taxonomy.categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-[160px]">
          <span className="sr-only">Batch</span>
          <select name="batch" defaultValue={batch ?? ''} className={selectClass}>
            <option value="">All batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <button className={buttonClass()}>Filter</button>
      </Form>

      {!result.data ? (
        <Alert tone="err">{messageForCode(result.error)}</Alert>
      ) : result.data.rows.length === 0 ? (
        <p className={`${panelClass} p-6 text-sm text-ink-2`}>
          {phase || q || category || batch
            ? 'No tests match. Clear the filters or look in another view.'
            : 'No published tests yet. Results appear here once a test is published.'}
        </p>
      ) : (
        <section className={`${panelClass} relative overflow-x-auto`} aria-label="Tests" tabIndex={0}>
          <table className={tableClass}>
            <thead>
              <tr>
                <th scope="col">Test</th>
                <th scope="col">Results</th>
                <th scope="col">Closes (IST)</th>
                <th scope="col" className="text-right!">
                  Submitted
                </th>
                <th scope="col" className="text-right!">
                  Average
                </th>
                <th scope="col">
                  <span className="sr-only">Report</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {result.data.rows.map((t) => {
                const chip = PHASE[t.phase];
                return (
                  <tr key={t.id}>
                    <td>
                      <Link href={`/t/tests/${t.id}/evaluate`} className="font-semibold text-ink">
                        {t.title}
                      </Link>
                      <div className="text-xs text-ink-3">
                        {[
                          t.category,
                          t.batches.join(', '),
                          t.evaluation_mode === 'instant' ? 'Marked on submit' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                    </td>
                    <td>
                      {chip ? <span className={chipClass(chip.tone)}>{chip.label}</span> : null}
                      {t.needs_reevaluation ? (
                        <span className={`${chipClass('bad')} ml-1.5`}>Re-run due</span>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap tabular-nums">{formatDateTime(t.closes_at)}</td>
                    <td className="text-right tabular-nums">{t.submitted}</td>
                    <td className="text-right tabular-nums">
                      {t.average === null ? '–' : `${formatScore(t.average)} / ${formatScore(t.max_score)}`}
                    </td>
                    <td className="text-right">
                      <Link href={`/t/tests/${t.id}/report`} className="text-sm whitespace-nowrap">
                        Report
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
